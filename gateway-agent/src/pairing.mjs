import {
  createHash,
  generateKeyPairSync,
  sign,
} from "node:crypto";
import {
  chmod,
  link,
  mkdir,
  readFile,
  rm,
  stat,
  writeFile,
} from "node:fs/promises";
import os from "node:os";
import path from "node:path";

export function defaultIdentityPath() {
  return process.env.TIKORA_NETWORK_AGENT_CONFIG ||
    path.join(os.homedir(), ".config", "tikora-network", "gateway-identity.json");
}

function isUuid(value) {
  return typeof value === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

function resolveGatewayEndpoint(value) {
  const input = value || process.env.TIKORA_NETWORK_GATEWAY_URL;
  if (!input) throw new Error("Set TIKORA_NETWORK_GATEWAY_URL to the deployed gateway Edge Function URL.");
  const url = new URL(input);
  if (url.protocol !== "https:" || url.username || url.password || url.search || url.hash) {
    throw new Error("The gateway endpoint must be an HTTPS URL without credentials, query or fragment.");
  }
  return url.toString().replace(/\/+$/, "");
}

function validatePublishableKey(value) {
  const key = value || process.env.TIKORA_NETWORK_PUBLISHABLE_KEY;
  if (!key || typeof key !== "string" || key.length < 20) {
    throw new Error("Set TIKORA_NETWORK_PUBLISHABLE_KEY to the project's public publishable/anon key.");
  }
  if (key.startsWith("sb_secret_") || /service[_-]?role/i.test(key)) {
    throw new Error("A server secret cannot be used by the gateway agent. Supply a public publishable/anon key.");
  }
  return key;
}

async function postJson(fetchImpl, endpoint, publishableKey, payload) {
  let response;
  try {
    response = await fetchImpl(endpoint, {
      method: "POST",
      headers: {
        apikey: publishableKey,
        "content-type": "application/json",
        accept: "application/json",
      },
      body: JSON.stringify(payload),
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(10000),
    });
  } catch {
    throw new Error("The gateway pairing service could not be reached. Check the endpoint and network connection.");
  }
  const text = await response.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch {}
  if (!response.ok) {
    const errors = {
      pairing_code_invalid_or_expired: "The pairing code is invalid, expired or already used.",
      gateway_proof_of_possession_failed: "The gateway proof was rejected.",
    };
    throw new Error(errors[data?.error] || "Gateway pairing failed with HTTP " + response.status + ".");
  }
  if (!data || typeof data !== "object") {
    throw new Error("The gateway pairing service returned an invalid response.");
  }
  return data;
}

async function assertIdentityPathAvailable(identityPath) {
  try {
    await stat(identityPath);
    throw new Error("A gateway identity already exists at " + identityPath + ". It will not be overwritten.");
  } catch (error) {
    if (error && error.code === "ENOENT") return;
    throw error;
  }
}

export async function createGatewayIdentity({
  code,
  gatewayName = process.env.TIKORA_NETWORK_GATEWAY_NAME || os.hostname() || "Tikora Gateway",
  endpoint,
  publishableKey,
  identityPath = defaultIdentityPath(),
  fetchImpl = fetch,
  agentVersion = "0.2.0",
  operatingSystem = process.platform,
} = {}) {
  if (typeof code !== "string" || !/^[A-Za-z0-9_-]{43}$/.test(code)) {
    throw new Error("Enter the 43-character one-time pairing code shown in TIKORA Network.");
  }
  if (typeof gatewayName !== "string" || gatewayName.trim().length < 1 || gatewayName.trim().length > 100) {
    throw new Error("Gateway name must contain between 1 and 100 characters.");
  }

  const apiBase = resolveGatewayEndpoint(endpoint);
  const publicKeyHeader = validatePublishableKey(publishableKey);
  const finalPath = path.resolve(identityPath);
  const parent = path.dirname(finalPath);
  const pendingPath = finalPath + ".pending";

  await mkdir(parent, { recursive: true, mode: 0o700 });
  try { await chmod(parent, 0o700); } catch {}
  await assertIdentityPathAvailable(finalPath);
  await assertIdentityPathAvailable(pendingPath);

  const { publicKey, privateKey } = generateKeyPairSync("ed25519");
  const publicKeyDer = publicKey.export({ type: "spki", format: "der" });
  const publicKeyBase64 = publicKeyDer.toString("base64");
  const privateKeyPem = privateKey.export({ type: "pkcs8", format: "pem" }).toString();
  const fingerprint = createHash("sha256").update(publicKeyDer).digest("hex");

  const claim = await postJson(
    fetchImpl,
    apiBase + "/v1/pairing/claim",
    publicKeyHeader,
    { code, public_key: publicKeyBase64 },
  );
  if (!isUuid(claim.pairing_id) ||
      typeof claim.challenge !== "string" ||
      !/^[A-Za-z0-9_-]{43}$/.test(claim.challenge) ||
      !Number.isFinite(Date.parse(claim.expires_at)) ||
      Date.parse(claim.expires_at) <= Date.now()) {
    throw new Error("The gateway pairing service returned an expired or invalid challenge.");
  }

  const proofMessage = "TIKORA_NETWORK_PAIRING_V1\n" + claim.pairing_id + "\n" + claim.challenge;
  const signature = sign(null, Buffer.from(proofMessage, "utf8"), privateKey).toString("base64url");
  const identity = {
    version: 1,
    status: "pending-completion",
    gatewayId: null,
    pairingId: claim.pairing_id,
    publicKey: publicKeyBase64,
    publicKeyFingerprint: fingerprint,
    privateKeyPem,
    gatewayEndpoint: apiBase,
    publishableKey: publicKeyHeader,
    agentVersion,
    operatingSystem,
    createdAt: new Date().toISOString(),
  };

  await writeFile(pendingPath, JSON.stringify(identity, null, 2) + "\n", {
    encoding: "utf8",
    flag: "wx",
    mode: 0o600,
  });
  try { await chmod(pendingPath, 0o600); } catch {}

  // Keep the pending key file when completion is ambiguous. A remote server
  // may have activated the gateway even if the response was lost.
  const complete = await postJson(
    fetchImpl,
    apiBase + "/v1/pairing/complete",
    publicKeyHeader,
    {
      pairing_id: claim.pairing_id,
      challenge: claim.challenge,
      signature,
      gateway_name: gatewayName.trim(),
      agent_version: agentVersion,
      operating_system: operatingSystem,
      capabilities: {
        writeAccess: false,
        operations: [],
        discovery: ["local-network-interfaces", "host-telemetry"],
      },
    },
  );
  if (!isUuid(complete.gateway_id) || complete.status !== "active") {
    throw new Error("The gateway was not confirmed as active. The protected pending identity was preserved at " + pendingPath + ".");
  }

  identity.gatewayId = complete.gateway_id;
  identity.status = "active";
  await writeFile(pendingPath, JSON.stringify(identity, null, 2) + "\n", {
    encoding: "utf8",
    mode: 0o600,
  });
  try { await chmod(pendingPath, 0o600); } catch {}
  await link(pendingPath, finalPath);
  await rm(pendingPath, { force: true });
  return {
    gatewayId: complete.gateway_id,
    identityPath: finalPath,
    publicKeyFingerprint: fingerprint,
    pairedAt: identity.createdAt,
  };
}

export async function loadGatewayIdentity(identityPath = defaultIdentityPath()) {
  const file = path.resolve(identityPath);
  const raw = await readFile(file, "utf8");
  const identity = JSON.parse(raw);
  if (identity.version !== 1 || identity.status !== "active" ||
      !isUuid(identity.gatewayId) || typeof identity.privateKeyPem !== "string" ||
      typeof identity.gatewayEndpoint !== "string" || typeof identity.publishableKey !== "string") {
    throw new Error("The saved gateway identity is incomplete or inactive.");
  }
  if (process.platform !== "win32") {
    const info = await stat(file);
    if ((info.mode & 0o077) !== 0) {
      throw new Error("Gateway identity permissions are too broad. Run chmod 600 on " + file + ".");
    }
  }
  return identity;
}

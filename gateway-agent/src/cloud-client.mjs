import { createHash, randomUUID, sign, createPrivateKey } from "node:crypto";
import { loadGatewayIdentity } from "./pairing.mjs";

const ALLOWED_PATHS = new Set([
  "/v1/gateway/heartbeat",
  "/v1/gateway/telemetry",
]);

export async function sendSignedGatewayRequest({
  identity,
  path,
  payload = null,
  fetchImpl = fetch,
  now = () => Date.now(),
}) {
  if (!identity || identity.status !== "active") {
    throw new Error("A successfully paired gateway identity is required.");
  }
  if (!ALLOWED_PATHS.has(path)) {
    throw new Error("This agent release supports signed heartbeat and telemetry only.");
  }
  const body = path === "/v1/gateway/heartbeat" ? "" : JSON.stringify(payload ?? {});
  const timestamp = String(Math.floor(now() / 1000));
  const nonce = randomUUID();
  const bodyHash = createHash("sha256").update(body).digest("hex");
  const message = [
    "TIKORA_NETWORK_GATEWAY_V1",
    "POST",
    path,
    timestamp,
    nonce,
    bodyHash,
  ].join("\n");
  const privateKey = createPrivateKey(identity.privateKeyPem);
  const signature = sign(null, Buffer.from(message, "utf8"), privateKey).toString("base64url");
  const url = identity.gatewayEndpoint.replace(/\/+$/, "") + path;

  let response;
  try {
    response = await fetchImpl(url, {
      method: "POST",
      headers: {
        apikey: identity.publishableKey,
        "content-type": "application/json",
        "x-tikora-gateway-id": identity.gatewayId,
        "x-tikora-timestamp": timestamp,
        "x-tikora-nonce": nonce,
        "x-tikora-signature": signature,
      },
      body,
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(10000),
    });
  } catch {
    throw new Error("Signed gateway request failed to reach TIKORA Network.");
  }
  const text = await response.text();
  let result = null;
  try { result = text ? JSON.parse(text) : null; } catch {}
  if (!response.ok) {
    throw new Error(result?.error || "Gateway API rejected the signed request (" + response.status + ").");
  }
  return result;
}

export async function sendLocalTelemetry({
  identityPath,
  collectTelemetry,
  fetchImpl = fetch,
  now,
}) {
  const identity = await loadGatewayIdentity(identityPath);
  const telemetry = await collectTelemetry();
  const heartbeat = await sendSignedGatewayRequest({
    identity, path: "/v1/gateway/heartbeat", payload: null, fetchImpl, now,
  });
  const stored = await sendSignedGatewayRequest({
    identity,
    path: "/v1/gateway/telemetry",
    payload: telemetry,
    fetchImpl,
    now,
  });
  return { heartbeat, telemetry: stored };
}

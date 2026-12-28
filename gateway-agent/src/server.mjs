import http from "node:http";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { discoverInterfaces, getCapabilities } from "./discovery.mjs";
import { createTelemetrySampler } from "./telemetry.mjs";
import { defaultIdentityPath } from "./pairing.mjs";
import { sendLocalTelemetry } from "./cloud-client.mjs";
import { startTelemetrySyncLoop } from "./sync-loop.mjs";

const PORT = Number(process.env.TIKORA_NETWORK_AGENT_PORT || 47831);
const ALLOWED_ORIGINS = new Set([
  "https://tikora-frontend-v2-tgs5.onrender.com",
  "https://tikora-network.onrender.com",
  "http://localhost:5173",
  "http://127.0.0.1:5173"
]);
const ALLOWED_HOSTS = new Set(["127.0.0.1", "localhost", "[::1]"]);
const sampleTelemetry = createTelemetrySampler();


function getCloudSyncIntervalMs() {
  const requested = Number(process.env.TIKORA_NETWORK_SYNC_INTERVAL_MS || 60_000);
  if (!Number.isFinite(requested)) return 60_000;
  return Math.min(15 * 60_000, Math.max(30_000, Math.floor(requested)));
}

function startOptionalCloudSync() {
  if (process.env.TIKORA_NETWORK_CLOUD_SYNC !== "true") return null;
  const intervalMs = getCloudSyncIntervalMs();
  return startTelemetrySyncLoop({
    intervalMs,
    run: () => sendLocalTelemetry({
      identityPath: defaultIdentityPath(),
      collectTelemetry: async () => sampleTelemetry()
    }),
    onSuccess: result => {
      console.log("Signed gateway heartbeat accepted; host telemetry " +
        String(result?.telemetry?.status || "accepted") + ".");
    },
    onError: error => {
      const message = error instanceof Error ? error.message : "unknown error";
      console.error("Signed gateway telemetry sync failed: " + message);
    }
  });
}

function sendJson(res, status, body, origin) {
  const headers = {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    "x-content-type-options": "nosniff",
    ...(origin && ALLOWED_ORIGINS.has(origin) ? {
      "access-control-allow-origin": origin,
      "vary": "Origin",
      "access-control-allow-methods": "GET, OPTIONS",
      "access-control-allow-headers": "Content-Type"
    } : {})
  };
  res.writeHead(status, headers);
  res.end(status === 204 ? undefined : JSON.stringify(body));
}

export function createAgentServer() {
  return http.createServer((req, res) => {
    const origin = req.headers.origin;
    let host = "";
    try {
      host = new URL(`http://${req.headers.host || ""}`).hostname;
    } catch {
      return sendJson(res, 400, { error: "invalid_host" });
    }
    if (!ALLOWED_HOSTS.has(host)) return sendJson(res, 403, { error: "local_host_only" });
    if (origin && !ALLOWED_ORIGINS.has(origin)) return sendJson(res, 403, { error: "origin_not_allowed" });
    if (req.method === "OPTIONS") return sendJson(res, 204, {}, origin);
    if (req.method !== "GET") return sendJson(res, 405, { error: "read_only_agent" }, origin);

    const url = new URL(req.url || "/", "http://127.0.0.1");
    if (url.pathname === "/health") {
      return sendJson(res, 200, { status: "ok", service: "tikora-network-gateway-agent", mode: "read-only" }, origin);
    }
    if (url.pathname === "/api/v1/capabilities") {
      return sendJson(res, 200, getCapabilities(), origin);
    }
    if (url.pathname === "/api/v1/telemetry") {
      return sendJson(res, 200, sampleTelemetry(), origin);
    }
    if (url.pathname === "/api/v1/interfaces") {
      return sendJson(res, 200, {
        collectedAt: new Date().toISOString(),
        hostname: os.hostname(),
        interfaces: discoverInterfaces()
      }, origin);
    }
    return sendJson(res, 404, { error: "route_not_found" }, origin);
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const server = createAgentServer();
  let stopCloudSync = null;
  server.listen(PORT, "127.0.0.1", () => {
    console.log(`Tikora Network Agent listening on http://127.0.0.1:${PORT}`);
    console.log("Read-only mode: no network configuration commands are available.");
    if (process.env.TIKORA_NETWORK_CLOUD_SYNC === "true") {
      const intervalMs = getCloudSyncIntervalMs();
      stopCloudSync = startOptionalCloudSync();
      console.log("Opt-in signed heartbeat and host telemetry sync enabled every " +
        Math.round(intervalMs / 1000) + " seconds.");
    } else {
      console.log("Cloud telemetry sync is disabled.");
    }
  });

  const shutdown = () => {
    if (stopCloudSync) stopCloudSync();
    server.close(() => process.exit(0));
  };
  process.once("SIGINT", shutdown);
  process.once("SIGTERM", shutdown);
}

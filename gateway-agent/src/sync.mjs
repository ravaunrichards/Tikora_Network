#!/usr/bin/env node
import { collectReadOnlyTelemetry } from "./telemetry.mjs";
import { defaultIdentityPath } from "./pairing.mjs";
import { sendLocalTelemetry } from "./cloud-client.mjs";

async function main() {
  if (process.env.TIKORA_NETWORK_CLOUD_SYNC !== "true") {
    throw new Error("Cloud telemetry sync is disabled. Set TIKORA_NETWORK_CLOUD_SYNC=true to explicitly opt in.");
  }
  const result = await sendLocalTelemetry({
    identityPath: defaultIdentityPath(),
    collectTelemetry: async () => collectReadOnlyTelemetry(),
  });
  process.stdout.write("Gateway heartbeat accepted.\n");
  process.stdout.write("Host telemetry stored: " + String(result.telemetry?.status || "accepted") + "\n");
  process.stdout.write("Only local host telemetry was sent; no router configuration was changed.\n");
}

main().catch(error => {
  process.stderr.write((error instanceof Error ? error.message : "Network telemetry sync failed.") + "\n");
  process.exitCode = 1;
});

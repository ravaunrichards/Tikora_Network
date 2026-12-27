#!/usr/bin/env node
import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";
import { createGatewayIdentity, defaultIdentityPath } from "./pairing.mjs";

async function main() {
  const terminal = createInterface({ input: stdin, output: stdout });
  try {
    const code = (await terminal.question("One-time TIKORA Network pairing code: ")).trim();
    const gatewayName = process.env.TIKORA_NETWORK_GATEWAY_NAME || undefined;
    stdout.write("Pairing gateway with the TIKORA Network service…\n");
    const result = await createGatewayIdentity({ code, gatewayName, identityPath: defaultIdentityPath() });
    stdout.write("\nGateway paired successfully.\n");
    stdout.write("Gateway ID: " + result.gatewayId + "\n");
    stdout.write("Identity file: " + result.identityPath + "\n");
    stdout.write("File permissions are restricted to the current operating-system user.\n");
    stdout.write("No router or network configuration has been changed.\n");
  } finally {
    terminal.close();
  }
}

main().catch(error => {
  process.stderr.write((error instanceof Error ? error.message : "Gateway pairing failed.") + "\n");
  process.exitCode = 1;
});

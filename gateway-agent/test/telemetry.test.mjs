import test from "node:test";
import assert from "node:assert/strict";
import { parseProcNetDev, collectReadOnlyTelemetry } from "../src/telemetry.mjs";

const SAMPLE = `Inter-| Receive                                                | Transmit
 face |bytes    packets errs drop fifo frame compressed multicast|bytes    packets errs drop fifo colls carrier compressed
  lo: 1000 10 0 0 0 0 0 0 2000 20 0 0 0 0 0 0
 eth0: 4096 40 1 2 0 0 0 0 8192 80 3 4 0 0 0 0`;

test("parses cumulative receive and transmit counters", () => {
  const rows = parseProcNetDev(SAMPLE);
  assert.equal(rows.length, 2);
  assert.deepEqual(rows[1], {
    name: "eth0",
    receiveBytes: 4096,
    receivePackets: 40,
    receiveErrors: 1,
    receiveDrops: 2,
    transmitBytes: 8192,
    transmitPackets: 80,
    transmitErrors: 3,
    transmitDrops: 4
  });
});

test("returns host telemetry and Linux interface counters without write operations", () => {
  const result = collectReadOnlyTelemetry({
    platform: "linux",
    uptimeSeconds: 120,
    loadAverage: [0.2, 0.1, 0.05],
    totalMemoryBytes: 1000,
    freeMemoryBytes: 400,
    readFile: () => SAMPLE
  });
  assert.equal(result.host.uptimeSeconds, 120);
  assert.equal(result.host.usedMemoryBytes, 600);
  assert.equal(result.network.available, true);
  assert.equal(result.network.interfaces[1].transmitBytes, 8192);
});

test("reports unsupported per-interface counters on non-Linux platforms", () => {
  const result = collectReadOnlyTelemetry({ platform: "darwin" });
  assert.equal(result.network.available, false);
  assert.deepEqual(result.network.interfaces, []);
});

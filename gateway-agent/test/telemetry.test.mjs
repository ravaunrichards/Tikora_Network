import test from "node:test";
import assert from "node:assert/strict";
import { parseProcNetDev, collectReadOnlyTelemetry, createTelemetrySampler } from "../src/telemetry.mjs";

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

test("calculates interface byte rates only from valid successive samples", () => {
  let tick = 1000;
  let received = 1000;
  let transmitted = 2000;
  const sample = createTelemetrySampler({
    now: () => tick,
    collect: () => ({
      collectedAt: new Date(tick).toISOString(),
      host: {},
      network: {
        available: true,
        source: "test",
        note: "test",
        interfaces: [{
          name: "eth0",
          receiveBytes: received,
          transmitBytes: transmitted
        }]
      }
    })
  });
  const first = sample();
  assert.equal(first.network.interfaces[0].receiveBytesPerSecond, null);
  tick += 2000;
  received += 6000;
  transmitted += 10000;
  const second = sample();
  assert.equal(second.network.interfaces[0].receiveBytesPerSecond, 3000);
  assert.equal(second.network.interfaces[0].transmitBytesPerSecond, 5000);
  tick += 1000;
  received = 5;
  transmitted = 10;
  const reset = sample();
  assert.equal(reset.network.interfaces[0].receiveBytesPerSecond, null);
});

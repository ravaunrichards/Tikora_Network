import os from "node:os";
import { readFileSync } from "node:fs";

export function parseProcNetDev(content) {
  const rows = [];
  for (const line of content.split(/\r?\n/).slice(2)) {
    const separator = line.indexOf(":");
    if (separator < 0) continue;
    const name = line.slice(0, separator).trim();
    const values = line.slice(separator + 1).trim().split(/\s+/).map(Number);
    if (!name || values.length < 16 || values.some(value => !Number.isFinite(value))) continue;
    rows.push({
      name,
      receiveBytes: values[0],
      receivePackets: values[1],
      receiveErrors: values[2],
      receiveDrops: values[3],
      transmitBytes: values[8],
      transmitPackets: values[9],
      transmitErrors: values[10],
      transmitDrops: values[11]
    });
  }
  return rows;
}

export function collectReadOnlyTelemetry({
  platform = process.platform,
  uptimeSeconds = os.uptime(),
  loadAverage = os.loadavg(),
  totalMemoryBytes = os.totalmem(),
  freeMemoryBytes = os.freemem(),
  readFile = readFileSync
} = {}) {
  let network = { available: false, source: null, interfaces: [], note: "Per-interface byte counters are not exposed by this agent on this operating system yet." };
  if (platform === "linux") {
    try {
      const content = readFile("/proc/net/dev", "utf8");
      network = {
        available: true,
        source: "linux-procfs",
        interfaces: parseProcNetDev(content),
        note: "Cumulative operating-system interface counters; no packets are captured or inspected."
      };
    } catch {
      network = { available: false, source: "linux-procfs", interfaces: [], note: "The operating system did not expose /proc/net/dev to this process." };
    }
  }
  return {
    collectedAt: new Date().toISOString(),
    host: {
      platform,
      architecture: os.arch(),
      uptimeSeconds: Math.floor(uptimeSeconds),
      loadAverage: loadAverage.map(value => Number(value.toFixed(2))),
      totalMemoryBytes,
      freeMemoryBytes,
      usedMemoryBytes: Math.max(0, totalMemoryBytes - freeMemoryBytes)
    },
    network
  };
}

export function createTelemetrySampler({ collect = collectReadOnlyTelemetry, now = () => Date.now() } = {}) {
  let previous = null;
  return function sample() {
    const capturedAt = now();
    const result = collect();
    const priorByName = new Map((previous?.interfaces ?? []).map(row => [row.name, row]));
    const elapsedSeconds = previous ? (capturedAt - previous.capturedAt) / 1000 : 0;
    if (result.network.available && elapsedSeconds > 0) {
      result.network.interfaces = result.network.interfaces.map(row => {
        const prior = priorByName.get(row.name);
        const countersValid = prior &&
          row.receiveBytes >= prior.receiveBytes &&
          row.transmitBytes >= prior.transmitBytes;
        return {
          ...row,
          receiveBytesPerSecond: countersValid
            ? Number(((row.receiveBytes - prior.receiveBytes) / elapsedSeconds).toFixed(1))
            : null,
          transmitBytesPerSecond: countersValid
            ? Number(((row.transmitBytes - prior.transmitBytes) / elapsedSeconds).toFixed(1))
            : null
        };
      });
    } else if (result.network.available) {
      result.network.interfaces = result.network.interfaces.map(row => ({
        ...row,
        receiveBytesPerSecond: null,
        transmitBytesPerSecond: null
      }));
    }
    previous = {
      capturedAt,
      interfaces: result.network.interfaces.map(row => ({
        name: row.name,
        receiveBytes: row.receiveBytes,
        transmitBytes: row.transmitBytes
      }))
    };
    return result;
  };
}

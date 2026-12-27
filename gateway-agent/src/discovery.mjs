import os from "node:os";

const PRIVATE_IPV4 = /^(10\\.|192\\.168\\.|172\\.(1[6-9]|2[0-9]|3[01])\\.)/;

export function discoverInterfaces(networkInterfaces = os.networkInterfaces()) {
  const rows = [];
  for (const [name, entries] of Object.entries(networkInterfaces)) {
    for (const item of entries ?? []) {
      rows.push({
        name,
        address: item.address,
        family: item.family,
        internal: Boolean(item.internal),
        netmask: item.netmask,
        mac: item.mac && item.mac !== "00:00:00:00:00:00" ? item.mac : null,
        cidr: item.cidr ?? null,
        scope: item.internal ? "loopback" : (item.family === "IPv4" && PRIVATE_IPV4.test(item.address) ? "private" : "external-or-unknown")
      });
    }
  }
  return rows.sort((a, b) => a.name.localeCompare(b.name) || a.address.localeCompare(b.address));
}

export function getCapabilities(platform = process.platform) {
  const linuxCountersAvailable = platform === "linux";
  return {
    agentVersion: "0.1.1",
    operatingSystem: platform,
    discovery: [
      "local-network-interfaces",
      "host-telemetry",
      ...(linuxCountersAvailable ? ["linux-interface-counters"] : [])
    ],
    operations: [],
    writeAccess: false,
    supportedAdapters: ["read-only-os-interface-inventory", ...(linuxCountersAvailable ? ["linux-procfs-interface-counters"] : [])],
    interfaceCounters: {
      available: linuxCountersAvailable,
      source: linuxCountersAvailable ? "linux-procfs" : null,
      note: linuxCountersAvailable
        ? "Cumulative counters are read from /proc/net/dev; throughput is estimated from successive samples."
        : "This operating system's per-interface byte counters are not collected by this agent yet."
    },
    limitations: [
      "No router, modem, switch, Wi-Fi or firewall settings are changed.",
      "Connected-device discovery and packet inspection are not enabled in this phase.",
      "Windows and macOS currently provide local interface inventory and host telemetry only; per-interface byte counters are not advertised as available.",
      "Hardware-specific operations require a separately reviewed adapter and explicit authorization."
    ]
  };
}

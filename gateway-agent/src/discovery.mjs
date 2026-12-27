import os from "node:os";

const PRIVATE_IPV4 = /^(10\.|192\.168\.|172\.(1[6-9]|2[0-9]|3[01])\.)/;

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
  return {
    agentVersion: "0.1.0",
    operatingSystem: platform,
    discovery: ["local-network-interfaces", "host-telemetry", "linux-interface-counters"],
    operations: [],
    writeAccess: false,
    supportedAdapters: ["read-only-os-interface-inventory"],
    limitations: [
      "No router, modem, switch, Wi-Fi or firewall settings are changed.",
      "Connected-device discovery and packet inspection are not enabled in this phase. Throughput rates are estimates derived from operating-system counters, not packet capture.",
      "Hardware-specific operations require a separately reviewed adapter and explicit authorization."
    ]
  };
}

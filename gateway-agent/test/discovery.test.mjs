import test from "node:test";
import assert from "node:assert/strict";
import { discoverInterfaces, getCapabilities } from "../src/discovery.mjs";

test("interface discovery returns normalized, sorted interface rows", () => {
  const rows = discoverInterfaces({
    wlan0: [{ address: "192.168.1.20", netmask: "255.255.255.0", family: "IPv4", mac: "aa:bb:cc:dd:ee:ff", internal: false, cidr: "192.168.1.20/24" }],
    lo: [{ address: "127.0.0.1", netmask: "255.0.0.0", family: "IPv4", mac: "00:00:00:00:00:00", internal: true, cidr: "127.0.0.1/8" }]
  });
  assert.equal(rows.length, 2);
  assert.equal(rows[0].name, "lo");
  assert.equal(rows[0].scope, "loopback");
  assert.equal(rows[1].scope, "private");
  assert.equal(rows[0].mac, null);
});

test("capabilities explicitly prohibit writes", () => {
  const caps = getCapabilities("linux");
  assert.equal(caps.writeAccess, false);
  assert.deepEqual(caps.operations, []);
  assert.ok(caps.discovery.includes("local-network-interfaces"));
});

test("Linux advertises only its implemented interface-counter adapter", () => {
  const caps = getCapabilities("linux");
  assert.equal(caps.interfaceCounters.available, true);
  assert.equal(caps.interfaceCounters.source, "linux-procfs");
  assert.ok(caps.supportedAdapters.includes("linux-procfs-interface-counters"));
});

test("Windows and macOS do not advertise unsupported interface counters", () => {
  for (const platform of ["win32", "darwin"]) {
    const caps = getCapabilities(platform);
    assert.equal(caps.interfaceCounters.available, false);
    assert.equal(caps.interfaceCounters.source, null);
    assert.ok(!caps.discovery.includes("linux-interface-counters"));
    assert.ok(!caps.supportedAdapters.includes("linux-procfs-interface-counters"));
    assert.equal(caps.writeAccess, false);
  }
});

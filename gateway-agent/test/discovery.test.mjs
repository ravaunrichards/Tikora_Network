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

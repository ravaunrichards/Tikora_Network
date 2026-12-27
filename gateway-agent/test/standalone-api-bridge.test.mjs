import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("standalone portal verifies the shared TIKORA session with Network API", async () => {
  const html = await readFile(new URL("../../index.html", import.meta.url), "utf8");
  assert.ok(html.includes("supabaseOrigin + '/functions/v1/tikora-network-api/v1/me'"));
  assert.ok(html.includes("apikey: message.publishableKey"));
  assert.ok(html.includes("Authorization: 'Bearer ' + message.accessToken"));
  assert.ok(html.includes("apiIdentity?.user?.id === user.id"));
  assert.ok(html.includes("TIKORA account + Network API connected"));
  assert.ok(html.includes("Network API is not reachable yet"));
});

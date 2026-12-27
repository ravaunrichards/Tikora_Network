import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');

test('premium dashboard exposes the core wired and wireless workspaces', () => {
  for (const id of ['overview', 'connections', 'ethernet', 'wireless', 'devices', 'security', 'routing', 'performance', 'laboratory', 'integrations', 'settings']) {
    assert.ok(html.includes('data-page="' + id + '"') || html.includes('id="page-' + id + '"'), 'missing workspace ' + id);
  }
  assert.match(html, /Network topology/);
  assert.match(html, /Ethernet & switches/);
  assert.match(html, /Wi-Fi & hotspots/);
});

test('standalone portal accepts only a verified TIKORA opener and session', () => {
  assert.match(html, /https:\/\/tikora-frontend-v2-tgs5\.onrender\.com/);
  assert.match(html, /event\.source !== window\.opener/);
  assert.match(html, /TIKORA_NETWORK_SESSION_V1/);
  assert.match(html, /TIKORA_NETWORK_SESSION_ACK_V1/);
  assert.match(html, /\/auth\/v1\/user/);
  assert.match(html, /expiresAt <= Date\.now\(\)/);
  assert.doesNotMatch(html, /localStorage\.setItem|sessionStorage\.setItem/);
});

test('dashboard is explicit about the hardware gateway boundary', () => {
  assert.match(html, /A web browser cannot independently turn on a radio/);
  assert.match(html, /gateway agent/);
  assert.match(html, /No live network configuration has been changed/);
});

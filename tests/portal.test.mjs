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


test('local agent connection is explicit, pinned to loopback, GET-only and credential-free', () => {
  assert.match(html, /id="connectLocalAgentBtn"/);
  assert.match(html, /const LOCAL_AGENT_BASE = 'http:\/\/127\.0\.0\.1:47831';/);
  assert.match(html, /new Set\(\['\/health', '\/api\/v1\/capabilities', '\/api\/v1\/interfaces', '\/api\/v1\/telemetry'\]\)/);
  const requester = html.slice(html.indexOf('async function requestLocalAgentJSON'), html.indexOf('function formatLocalBytes'));
  assert.match(requester, /method: 'GET'/);
  assert.match(requester, /mode: 'cors'/);
  assert.match(requester, /credentials: 'omit'/);
  assert.match(requester, /cache: 'no-store'/);
  assert.match(requester, /redirect: 'error'/);
  assert.match(requester, /targetAddressSpace: 'loopback'/);
  assert.doesNotMatch(requester, /Authorization|apikey|accessToken|publishableKey|localStorage|sessionStorage/);
});

test('local agent responses must prove the service is read-only before display', () => {
  const connector = html.slice(html.indexOf('async function connectLocalAgent'), html.indexOf('function disconnectLocalAgent'));
  assert.match(connector, /health\.service !== 'tikora-network-gateway-agent'/);
  assert.match(connector, /health\.mode !== 'read-only'/);
  assert.match(connector, /capabilities\.writeAccess !== false/);
  assert.match(connector, /capabilities\.operations\.length !== 0/);
  assert.match(html, /description\.append\(name, address\)/);
  assert.match(html, /row\.textContent = String\(item\.name/);
  assert.doesNotMatch(connector, /innerHTML/);
  assert.match(html, /No router or LAN device has been paired/);
});

test('local-agent page distinguishes this host from router and connected-device telemetry', () => {
  assert.match(html, /Inspect this computer safely/);
  assert.match(html, /does not connect to your modem or router/);
  assert.match(html, /Local host traffic counters/);
  assert.match(html, /not a measurement of your router WAN link/);
  assert.match(html, /Pairing identity is available; router-control adapters are not yet enabled/);
  assert.match(html, /Remote WAN, Wi-Fi, hotspot, Ethernet, VLAN, firewall, DHCP, DNS, routing and device-control operations still require supported vendor\/firmware adapters/);
  assert.match(html, /does not grant router access/);
});


test('loopback permission is queried safely and a denied permission blocks the request', () => {
  const connector = html.slice(html.indexOf('async function queryLoopbackPermission'), html.indexOf('async function connectLocalAgent'));
  assert.match(connector, /navigator\.permissions\.query\(\{ name: 'loopback-network' \}\)/);
  assert.match(connector, /catch \{\s*return 'prompt'/);
  const connect = html.slice(html.indexOf('async function connectLocalAgent'), html.indexOf('function disconnectLocalAgent'));
  assert.match(connect, /permissionState === 'denied'/);
  assert.match(connect, /loopback_permission_denied/);
  assert.match(html, /allow Loopback network access/);
});


test('standalone portal exposes TIKORA-authenticated workspace management without a second login', () => {
  assert.match(html, /id="networkWorkspacePanel"/);
  assert.match(html, /id="networkWorkspaceForm"/);
  assert.match(html, /id="networkWorkspaceSelect"/);
  assert.match(html, /id="networkWorkspaceCreate"/);
  assert.match(html, /Open Tikora Network from the Network feature inside TIKORA/);
  assert.match(html, /sharedTikoraSession = \{/);
  assert.match(html, /void refreshNetworkWorkspaces\(\)/);
});

test('workspace API requests are allowlisted, authenticated, and do not persist the bearer token', () => {
  const api = html.slice(html.indexOf('function isAllowedNetworkApiRoute'), html.indexOf('function replaceWithMessage'));
  assert.match(api, /path === '\/v1\/workspaces'/);
  assert.match(api, /method === 'GET' \|\| method === 'POST'/);
  assert.match(api, /gateways\\|devices/);
  assert.match(api, /credentials: 'omit'/);
  assert.match(api, /Authorization: 'Bearer ' \+ session\.accessToken/);
  assert.match(api, /session\.expiresAt <= Date\.now\(\)/);
  assert.match(api, /session\.networkApiConnected/);
  assert.match(api, /cache: 'no-store'/);
  assert.doesNotMatch(api, /localStorage|sessionStorage|innerHTML/);
});

test('workspace and inventory views safely render API records as text', () => {
  const renderer = html.slice(html.indexOf('function renderWorkspaceInventoryList'), html.indexOf('async function refreshSelectedNetworkWorkspace'));
  assert.match(renderer, /document\.createElement/);
  assert.match(renderer, /\.textContent = String/);
  assert.match(renderer, /container\.appendChild\(row\)/);
  assert.doesNotMatch(renderer, /innerHTML/);
  assert.match(html, /No enrolled gateways/);
  assert.match(html, /server-managed/);
});

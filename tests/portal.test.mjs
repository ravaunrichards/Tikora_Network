# Tikora Network

Premium, balanced wired + wireless network operations platform. Standalone web application with an implemented first-party full-page feature inside TIKORA.

## Product boundary

The web dashboard is a control plane and observability interface. Real network operations require a trusted local gateway agent and/or supported router, modem, switch, access point, OS networking API, or vendor API. A browser-only website cannot turn itself into a modem, router, hotspot, repeater, Ethernet switch, or radio transmitter.

Current verified delivery: premium standalone dashboard; TIKORA full-page feature and shared Supabase Auth session; deployed authenticated read-only Network API v1; strict origin/source validation for the standalone SSO handoff; and a local Node.js gateway agent that reads host interface inventory and supported host telemetry. The cloud API does not yet enroll or proxy a local agent. The standalone dashboard must not be treated as a live router-management console: its overview metrics and topology are presentation placeholders until a gateway is enrolled and telemetry is connected. Router discovery, device inventory, configuration writes, Wi-Fi/hotspot control, switch/VLAN control, firewall/VPN management, audit-backed changes and backups are not implemented.

## Modules

- WAN, modem and ISP connection inventory
- Router, routing, NAT, DHCP, DNS and IPAM
- Ethernet interfaces, managed switches, VLANs and PoE where supported
- Wi-Fi, hotspot, guest access, mesh, extender and repeater management
- Connected-device discovery and access policy
- Firewall, VPN and security controls
- Traffic analytics, speed, latency, jitter, packet-loss and diagnostics
- Safe network topology and configuration laboratory
- Gateway integrations, audit history and configuration backups

## Local preview

Open `index.html` in a modern browser. No build step or third-party runtime dependency is required for the initial dashboard.

## Deployment

Primary standalone deployment:
- Live site: https://tikora-network.onrender.com
- Render service: `tikora-network` (static site, free plan)
- Repository: `ravaunrichards/Tikora_Network`
- Branch: `main`
- Automatic deployment: enabled for commits to `main`

GitHub Pages remains an optional fallback workflow in `.github/workflows/pages.yml`; it is not required for the Render deployment.

## Shared TIKORA sign-in

Open the standalone portal using **Open standalone** from the signed-in TIKORA Network feature. The parent and portal exchange a short-lived session message using a strict origin/source check; the portal verifies the token with the existing TIKORA Supabase Auth project. The access token stays in memory only and is never placed in a URL or local storage. There is no separate Network Hub account or password. Direct visits without a TIKORA opener remain unlinked until opened from the authenticated TIKORA workspace.

## Security principles

- Never expose Supabase service-role keys, router passwords, SSH private keys, VPN secrets or vendor tokens in browser code.
- Use the existing TIKORA Supabase Auth project for integrated SSO; do not create a parallel identity store.
- Keep gateway credentials and privileged operations server-side or in the local agent.
- Require explicit authorization, least privilege, input validation, audit records and confirmation for disruptive network changes.
- Pair local agents with short-lived one-time codes and rotate credentials.
- Do not silently change firewall, WAN, DHCP, DNS, Wi-Fi or VLAN settings.

## Delivery status

- [x] Standalone repository and free Render static-site service created.
- [x] TIKORA full-page feature route and shared sign-in gate integrated in source.
- [x] Authenticated read-only Network API v1 deployed to the existing TIKORA Supabase project with `verify_jwt` enabled.
- [x] Standalone SSO handoff verifies the same Supabase user and does not persist access tokens in URLs or browser storage.
- [x] Local gateway agent scaffolded with loopback-only read-only endpoints, interface inventory and supported host telemetry.
- [x] Gateway agent security and API tests added to CI.
- [ ] Latest standalone portal source commit confirmed live on Render.
- [ ] Latest TIKORA source commit confirmed live on Render and Android delivery workflow passed.
- [ ] Real authenticated browser SSO round-trip verified on the live domains.
- [ ] Gateway enrollment, remote agent relay, device discovery and per-workspace storage/RLS implemented.
- [ ] Vendor/OS-specific network control adapters, approval/audit flow and rollback tested on real supported hardware.

The final four items require a live authenticated user session and/or a device/router the owner controls. Until those gates pass, the portal remains a secure integration foundation and read-only local agent—not a fully operational router-management product. No dashboard placeholder is evidence that a network setting was changed.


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
  assert.match(api, /\/(gateways\|devices)\$\/i/);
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
  assert.match(html, /No gateway has been enrolled yet/);
  assert.match(html, /server-managed/);
});

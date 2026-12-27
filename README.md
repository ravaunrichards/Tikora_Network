# Tikora Network

Premium, balanced wired + wireless network operations platform. Standalone web application with an implemented first-party full-page feature inside TIKORA.

## Product boundary

The web dashboard is a control plane and observability interface. Real network operations require a trusted local gateway agent and/or supported router, modem, switch, access point, OS networking API, or vendor API. A browser-only website cannot turn itself into a modem, router, hotspot, repeater, Ethernet switch, or radio transmitter.

Current verified delivery includes:
- Premium standalone dashboard and full-page TIKORA feature with the existing TIKORA sign-in session.
- Authenticated Supabase Edge Function API with workspace list/create and workspace-scoped gateway/device registry reads.
- Additive Network database foundation: seven workspace, membership, gateway, device, telemetry, configuration-job and audit tables, all with RLS.
- Workspace creation RPC that creates the owner membership and audit event transactionally.
- Local Node.js agent with loopback-only read-only endpoints for host interface inventory and supported host telemetry.
- An opt-in standalone portal connection to the local agent on the same computer as the browser. The portal sends no TIKORA token or Supabase key to the local agent and does not upload the returned host data.

The source now includes one-time Ed25519 gateway enrollment, replay-resistant signed heartbeat/host-telemetry ingestion, and a five-minute pairing-code flow in the TIKORA Gateway page. Production pairing remains gated until migration 224 (the pairing-session and nonce tables) is confirmed applied to the live Supabase project. The workspace telemetry-read API/UI enhancement was merged into TIKORA source in PR #638; its production deployment and authenticated browser verification are still pending. The local agent does not discover arbitrary LAN clients, report router WAN throughput, or change network settings. The standalone dashboard's overview metrics and topology remain clearly labeled presentation placeholders until a real gateway and telemetry pipeline are enrolled. Router discovery, device inventory ingestion, configuration writes, Wi-Fi/hotspot control, switch/VLAN control, firewall/VPN management and backups are not implemented.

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

These are product modules, not a claim that all hardware operations are currently available.

## Local preview

Open `index.html` in a modern browser. No build step or third-party runtime dependency is required for the initial dashboard.

## Deployment

Primary standalone deployment:
- Live site: https://tikora-network.onrender.com
- Render service: `tikora-network` (static site, free plan)
- Repository: `ravaunrichards/Tikora_Network`
- Branch: `main`
- Automatic deployment: enabled for commits to `main`

GitHub Pages remains an optional manual fallback workflow in `.github/workflows/pages.yml`; it is not required for the Render deployment.

## Shared TIKORA sign-in

Open the standalone portal using **Open standalone** from the signed-in TIKORA Network feature. The parent and portal exchange a short-lived session message using strict origin/source checks; the portal verifies the token with the existing TIKORA Supabase Auth project. The access token stays in memory only and is never placed in a URL or local storage. There is no separate Network Hub account or password. Direct visits without a TIKORA opener remain unlinked until opened from the authenticated TIKORA workspace.

The standalone portal's local-agent connector is separate from SSO. It connects only to `http://127.0.0.1:47831` on the computer running the browser, only after the user presses Connect. It requests GET endpoints, omits credentials, checks the agent's read-only capability declaration, and keeps results in page memory.

## Security principles

- Never expose Supabase service-role keys, router passwords, SSH private keys, VPN secrets or vendor tokens in browser code.
- Use the existing TIKORA Supabase Auth project for integrated SSO; do not create a parallel identity store.
- Workspace reads use the existing user JWT and database RLS; authentication alone is not workspace authorization.
- Gateway credentials and privileged operations must remain server-side or in a properly secured local agent.
- Require explicit authorization, least privilege, input validation, audit records and confirmation for disruptive network changes.
- Pair local agents with short-lived one-time codes and rotate credentials before enabling enrollment.
- Do not silently change firewall, WAN, DHCP, DNS, Wi-Fi or VLAN settings.

## Delivery status

- [x] Standalone repository and Render static-site service created.
- [x] TIKORA full-page feature route and shared sign-in gate integrated in source.
- [x] Authenticated Network API deployed with `verify_jwt=true`, server-side Auth verification and explicit CORS origins.
- [x] Additive migration 223 applied to the existing TIKORA Supabase project and reconciled to version `20261227230011`.
- [x] Seven Network foundation tables created with RLS and least-privilege grants.
- [x] Workspace creation RPC creates an owner membership and audit event in one transaction.
- [x] Authenticated API routes for workspace list/create and workspace-scoped gateway/device registry reads.
- [x] Live SQL smoke tests for owner creation/read, audit event creation and non-member workspace isolation; test transactions rolled back.
- [x] Supabase security advisor completed with no Network-specific findings.
- [x] Local read-only gateway agent and explicit portal connection implemented; standalone CI passed.
- [x] Opt-in Ed25519 pairing CLI, signed heartbeat/host telemetry client, and replay-protected gateway Edge Function source implemented.
- [x] TIKORA Gateway page source includes five-minute one-use pairing code, registered gateway inventory and agent CLI guidance.
- [x] Pairing session/nonce migration 224 applied in production; the pairing-session and replay-nonce tables exist and remain unreadable by `anon` and `authenticated`.
- [x] Workspace telemetry-read endpoint and dashboard panel in PR #638 merged after CI, Android and browser checks passed.
- [x] Workspace telemetry-read endpoint and dashboard panel deployed to the TIKORA frontend/backend release; live telemetry records still require an enrolled gateway.
- [x] TIKORA Android delivery passed on source commit `ea818b09a87913b5fdb0969b04e268859d5b0071`.
- [ ] Latest standalone portal source commit confirmed live on Render. The Render service still reports an older deployed commit and is not starting a new deploy after Git pushes, despite auto-deploy being enabled.
- [x] TIKORA frontend telemetry-enabled release confirmed live on Render at commit `04d612f52b440af0e259c2d6f58d2c46e550df86`; backend release confirmed live at `e035b95436f2a70cc53313b35ad2c33a6b3b9ed9`.
- [ ] Full live authenticated browser SSO round-trip verified on the production domains.
- [ ] Complete a real secure gateway enrollment/pairing and signed telemetry round-trip on an authorized computer; production Edge Functions and pairing tables are deployed, but no gateway is currently enrolled. Credential rotation, revocation UI and remote relay are separate steps.
- [ ] Device inventory and telemetry ingestion from a paired gateway.
- [ ] Vendor/OS-specific network control adapters, approval/audit flow and rollback tested on real supported hardware.

The remaining items require the standalone Render source deployment, a real authenticated browser session, and/or a device/router the owner controls. Until those gates pass, Tikora Network is an authenticated workspace foundation and read-only local agent—not a fully operational router-management product. No dashboard placeholder is evidence that a network setting was changed.

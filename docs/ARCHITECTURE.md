# Tikora Network architecture

**Release status (2026-12-27):** authenticated workspace control plane, Ed25519 gateway enrollment, replay-resistant signed heartbeat/host-telemetry ingestion, workspace telemetry reads and owner/admin gateway revocation are deployed. Full router administration and real-device acceptance remain external gates.

## Logical components

1. **Web control plane:** standalone dashboard and full-page TIKORA feature for workspace management, gateway registry, host telemetry and revocation.
2. **TIKORA identity:** existing Supabase Auth project and active TIKORA session. No separate Network user database or login flow.
3. **User/workspace API:** authenticated Supabase Edge Function `tikora-network-api`. It independently verifies the user's bearer session and performs workspace-scoped operations.
4. **Gateway data plane:** Supabase Edge Function `tikora-network-gateway`. It receives agent pairing, heartbeat and telemetry requests signed with the registered Ed25519 key.
5. **Local gateway agent:** opt-in Node.js companion installed on a computer the operator owns or is authorized to administer. It has loopback-only read endpoints and explicit opt-in cloud sync.
6. **Database:** additive TIKORA migrations for workspaces, members, gateways, device registry, telemetry, configuration-job foundation, audit events, pairing sessions and replay nonces. RLS separates member-readable data from server-only enrollment state.
7. **Hardware adapters (future):** Linux NetworkManager/netlink/nftables, Windows networking APIs, Android tethering APIs subject to OS/OEM privileges, and vendor APIs such as RouterOS/OpenWrt/UniFi only where supported and authorized.
8. **Simulation engine (future):** isolated logical topology and configuration validation. A simulation must never report itself as live hardware telemetry.

## Production deployment

- `tikora-network-api`: active Edge Function v12, `verify_jwt=true`.
- `tikora-network-gateway`: active Edge Function v5; `verify_jwt=false` at the platform layer, with mandatory Ed25519 application-level signatures, timestamp checks, nonce replay protection and revoked-device checks.
- Supabase canonical migration sequence: 226.
- TIKORA frontend and backend Render services: live on commit `af7d25b6d3f4f14d273fc829750353e5d496f609`.
- Standalone Render portal: live on commit `38fdc330e35abcf0179d21b1e5dde8a974f0045a`.

## Implemented control-plane contract

- The user API requires a valid TIKORA Supabase bearer session and independently verifies the user with Supabase Auth.
- Workspace and registry reads use the caller's bearer token and PostgreSQL RLS; a user must have active workspace membership.
- Workspace creation derives ownership from `auth.uid()`, creates owner membership and audit event transactionally.
- Pairing-code creation requires workspace owner/admin/operator role, stores only a SHA-256 hash of the one-time code and applies a five-minute expiry.
- Gateway registration requires proof of possession for the matching Ed25519 private key; the private key remains on the local gateway computer.
- Heartbeat and telemetry requests are signed over HTTP method, route, timestamp, nonce and SHA-256 body hash. The service rejects stale and replayed requests and inactive/revoked gateways.
- The owner/admin revocation operation marks the gateway revoked, writes an audit event and is idempotent.
- Read operations are separate from gateway writes. Browser clients cannot directly insert/update gateway, device, telemetry, job or audit records.
- The local agent binds only to `127.0.0.1`, exposes GET-only routes, accepts no shell/remote-command request and does not receive the browser's TIKORA access token.

## Implemented user/workspace API resources

Base URL: `https://wqakxkumflxptmhwktoz.supabase.co/functions/v1/tikora-network-api`.

- `GET /health`, `GET /v1/status`
- `GET /v1/me`
- `GET /v1/workspaces`
- `POST /v1/workspaces`
- `POST /v1/workspaces/{workspace_id}/pairing`
- `GET /v1/workspaces/{workspace_id}/gateways`
- `GET /v1/workspaces/{workspace_id}/devices`
- `GET /v1/workspaces/{workspace_id}/telemetry`
- `POST /v1/workspaces/{workspace_id}/gateways/{gateway_id}/revoke`

## Implemented gateway data plane resources

Base URL: `https://wqakxkumflxptmhwktoz.supabase.co/functions/v1/tikora-network-gateway`.

- `POST /v1/pairing/claim`
- `POST /v1/pairing/complete`
- `POST /v1/gateway/heartbeat`
- `POST /v1/gateway/telemetry`

The data-plane endpoint's disabled platform JWT switch is not anonymous trust. Every request must satisfy the gateway's Ed25519 signature, timestamp, nonce, body-hash and active/revoked identity checks.

## TIKORA single-sign-on handoff

- The integrated TIKORA route receives the active `Session` from the main app and uses the central sign-in gate; it does not create an independent auth client or account table.
- The **Open standalone** action opens the pinned Render standalone origin `https://tikora-network.onrender.com` and waits for the expected readiness message from that popup window.
- The parent sends the session only to the pinned standalone origin; no access token is placed in a query string.
- The standalone page accepts messages only from approved TIKORA origins, checks `event.source === window.opener`, validates expiry/Supabase host and verifies the session with Supabase Auth.
- The access token is held in page memory only. The standalone page does not persist credentials or create a second sign-in system.

A complete authenticated browser SSO round-trip between the two production domains has not yet been performed in this release verification because no authenticated browser session was available.

## Local agent and privacy boundary

- The local HTTP service listens on loopback only and exposes GET-only health, capability, interface and telemetry endpoints.
- The portal connects only after an explicit user action. It omits credentials from local requests and keeps returned data in page memory.
- Cloud sync is disabled by default and is explicitly enabled by the operator.
- Telemetry is limited to host platform, architecture, uptime, memory, load averages and supported interface counters. It is not router WAN throughput, packet capture or LAN inventory.

## Future capabilities — not implemented

- LAN-wide client discovery and device-inventory ingestion.
- Router/modem configuration, WAN status/control, NAT/routing and failover.
- Wi-Fi/hotspot/guest access, mesh/extender/repeater and radio control.
- Switch/VLAN/PoE operations.
- Firewall/VPN/DHCP/DNS changes.
- Remote configuration jobs, vendor adapters, approvals, preview, rollback and automated backups.
- General-purpose remote shell or arbitrary OS commands.

A browser cannot physically transmit Wi-Fi, repeat a signal, switch Ethernet frames or control an operating system without supported physical hardware and authorized software. The roadmap must be implemented per adapter, with explicit capabilities, authorization, audit, preview and tested recovery.

# Tikora Network architecture

## Logical components

1. Web control plane: dashboard, topology, device inventory, policies, reports and operator workflows.
2. TIKORA identity: reuse the existing Supabase Auth project and existing session in the integrated deployment. Standalone mode must be configured against the same approved identity provider rather than minting a separate account database.
3. Network API: authenticated, tenant-scoped API for inventory, telemetry, jobs, policy drafts and audit events.
4. Local gateway agent: privileged connector installed on a host the operator owns. It discovers local interfaces and communicates with compatible network equipment using supported OS and vendor interfaces.
5. Adapters: Linux NetworkManager/netlink/nftables, Windows supported networking APIs, Android supported tethering APIs subject to OS/OEM privileges, and vendor APIs such as RouterOS, OpenWrt, UniFi or other documented interfaces where authorized.
6. Simulation engine: isolated logical topology and configuration validation. Simulation never reports itself as live hardware telemetry.

## Control-plane contract

- All requests carry authenticated user, tenant/workspace and capability scope.
- Agent pairing uses a one-time short-lived code, device identity, signed challenge and rotating credentials.
- Read operations are separate from write operations.
- Write operations are represented as jobs with a validated preview, explicit operator confirmation, idempotency key, audit record and result.
- Risky changes (WAN, firewall, DHCP, DNS, VLAN, Wi-Fi security) require rollback plan and recovery timeout.
- The agent rejects unknown commands, untrusted origins, stale credentials and unsupported capabilities.

## Suggested API resources

- GET /api/v1/gateways
- POST /api/v1/gateways/pairing-sessions
- POST /api/v1/gateways/pairing-sessions/:id/complete
- GET /api/v1/gateways/:id/capabilities
- GET /api/v1/gateways/:id/interfaces
- GET /api/v1/gateways/:id/devices
- GET /api/v1/gateways/:id/telemetry
- POST /api/v1/network-jobs (validated draft)
- POST /api/v1/network-jobs/:id/confirm
- GET /api/v1/audit-events

## TIKORA single-sign-on handoff

- The integrated TIKORA route receives the active `Session` from the main app and uses the central sign-in gate; it does not create an independent auth client or account table.
- The **Open standalone** action opens the GitHub Pages origin and waits for `TIKORA_NETWORK_READY_V1` from that exact popup window.
- The parent sends `TIKORA_NETWORK_SESSION_V1` only to the pinned standalone origin, with the current access token, expiry, existing Supabase URL and publishable key. No token is placed in a query string.
- The standalone page accepts messages only from the verified TIKORA production origin (and explicit local development origins), checks `event.source === window.opener`, validates expiry and Supabase host, and calls `/auth/v1/user` to verify the session.
- The access token is held in page memory only. The portal acknowledges the authenticated user ID to the exact opener. It does not persist credentials or create a second sign-in system.

## TIKORA integration

- Mount as a full-page TIKORA feature route, not an iframe-sized mini panel.
- Use the existing TIKORA navigation and shared session.
- Reuse the existing Supabase project; add only additive, namespaced tables and policies after inspecting current schema and migration history.
- No duplicate login, signup, user table, or independent auth provider.
- Keep standalone routes and the integrated route using the same application modules and API contracts.

## Non-goals / truthful limits

A web page cannot transmit Wi-Fi radio signals, physically repeat a wireless network, modulate a broadband line, switch Ethernet frames, or gain privileged control of an OS interface without an appropriate physical interface and authorized software. Capabilities must be detected and presented per adapter/hardware combination.

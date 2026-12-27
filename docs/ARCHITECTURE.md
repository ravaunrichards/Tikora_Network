# Tikora Network architecture

## Logical components

1. Web control plane: dashboard, workspace directory, gateway/device registry views, topology, policies, reports and operator workflows.
2. TIKORA identity: reuse the existing Supabase Auth project and existing session in the integrated deployment. Standalone mode uses the same approved identity provider rather than minting a separate account database.
3. Network API: authenticated, workspace-scoped API for workspace creation/listing and gateway/device registry reads. Future phases may add pairing, telemetry, jobs and audit event query APIs.
4. Local gateway agent: opt-in Node.js companion installed on a host the operator owns. It exposes loopback-only read-only health, capabilities, interface inventory and supported host telemetry.
5. Adapters: future Linux NetworkManager/netlink/nftables, Windows supported networking APIs, Android supported tethering APIs subject to OS/OEM privileges, and vendor APIs such as RouterOS, OpenWrt, UniFi or other documented interfaces where authorized.
6. Simulation engine: isolated logical topology and configuration validation. Simulation never reports itself as live hardware telemetry.

## Implemented control-plane contract

- All Network API routes require a valid TIKORA Supabase bearer session; the function independently verifies the user with Supabase Auth.
- Workspace and registry reads use the caller's bearer token and PostgreSQL RLS; a user must have an active workspace membership.
- Workspace creation derives its owner from `auth.uid()`, creates owner membership and audit event transactionally, and is restricted to authenticated callers.
- Read operations are separate from write operations.
- Browser clients cannot write gateway, device, telemetry, job or audit records.
- The local agent binds only to `127.0.0.1`, exposes GET-only routes and no write capabilities, and receives no TIKORA access token or Supabase key from the portal.

## Implemented API resources

Base URL: `https://wqakxkumflxptmhwktoz.supabase.co/functions/v1/tikora-network-api`.

- `GET /v1/me`
- `GET /v1/workspaces`
- `POST /v1/workspaces`
- `GET /v1/workspaces/{workspace_id}/gateways`
- `GET /v1/workspaces/{workspace_id}/devices`

## Future API resources — not enabled

- POST /v1/workspaces/:id/gateway-pairing-sessions
- POST /v1/gateway-pairing-sessions/:id/complete
- POST /v1/gateways/:id/credential-rotation
- POST /v1/gateways/:id/revocation
- GET /v1/gateways/:id/capabilities
- GET /v1/gateways/:id/interfaces
- GET /v1/gateways/:id/telemetry
- POST /v1/network-jobs (validated draft)
- POST /v1/network-jobs/:id/confirm
- GET /v1/audit-events

No pairing, credential issuance, telemetry ingestion, hardware control, or job execution route is currently deployed.

## TIKORA single-sign-on handoff

- The integrated TIKORA route receives the active `Session` from the main app and uses the central sign-in gate; it does not create an independent auth client or account table.
- The **Open standalone** action opens the Render standalone origin `https://tikora-network.onrender.com` and waits for `TIKORA_NETWORK_READY_V1` from that exact popup window.
- The parent sends `TIKORA_NETWORK_SESSION_V1` only to the pinned standalone origin, with the current access token, expiry, existing Supabase URL and publishable key. No token is placed in a query string.
- The standalone page accepts messages only from the verified TIKORA production origin (and explicit local development origins), checks `event.source === window.opener`, validates expiry and Supabase host, and calls `/auth/v1/user` to verify the session.
- The access token is held in page memory only. The portal acknowledges the authenticated user ID to the exact opener. It does not persist credentials or create a second sign-in system.
- Live browser SSO round-trip testing against both production domains remains outstanding.

## TIKORA integration

- Mount as a full-page TIKORA feature route, not an iframe-sized mini panel.
- Use the existing TIKORA navigation and shared session.
- Reuse the existing Supabase project; add only additive, namespaced tables and policies after inspecting current schema and migration history.
- No duplicate login, signup, user table, or independent auth provider.
- Keep standalone routes and the integrated route using the same application modules and API contracts.

## Non-goals / truthful limits

A web page cannot transmit Wi-Fi radio signals, physically repeat a wireless network, modulate a broadband line, switch Ethernet frames, or gain privileged control of an OS interface without an appropriate physical interface and authorized software. Capabilities must be detected and presented per adapter/hardware combination.

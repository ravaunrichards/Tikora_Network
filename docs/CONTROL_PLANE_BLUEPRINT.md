# Tikora Network authenticated control-plane blueprint

**Status:** workspace control plane, secure Ed25519 gateway enrollment, signed heartbeat/host-telemetry ingestion, workspace telemetry reads and owner/admin gateway revocation are implemented and deployed. Real-device acceptance and router hardware operations remain outstanding.

**Verification date:** 2026-12-27

## Integration invariants

- Integrated TIKORA uses the existing Supabase project `wqakxkumflxptmhwktoz`, existing Auth users, existing `public.profiles.id` UUIDs, and the active TIKORA session.
- Do not create a second user table, signup/login flow, Supabase project or independent identity provider.
- Standalone mode uses the same approved TIKORA identity configuration. The browser SSO handoff is not a substitute for API authorization.
- The user/workspace API validates the Supabase access token server-side and checks the Auth identity. Never trust a user ID, role, workspace ID or capability supplied only by the browser.
- Workspace reads use the caller's existing bearer token through PostgREST; PostgreSQL RLS and explicit active membership enforce access.
- Gateway requests use Ed25519 proof-of-possession signatures, timestamps, nonces and body hashes. They do not use the TIKORA user's access token.
- No paid network-management API or hosted third-party network service is required by this architecture.

## Production migration state

The production Supabase project has the canonical TIKORA migration history through sequence 226. The Network migrations are:

- `223_Tikora_Network_Workspace_And_Gateway_Foundation.sql` — seven additive workspace/registry tables and workspace membership/RLS foundation.
- `224_Tikora_Network_Secure_Gateway_Pairing.sql` — pairing-session and request-nonce storage for one-time enrollment and replay protection.
- `226_Tikora_Network_Gateway_Revocation.sql` — owner/admin revocation RPC and audit event.

Migration 225 is an unrelated existing TIKORA cash-to-coin migration and remains in the canonical sequence.

### Tables

The seven foundation tables are:

- `tikora_network_workspaces`
- `tikora_network_workspace_members`
- `tikora_network_gateways`
- `tikora_network_devices`
- `tikora_network_telemetry`
- `tikora_network_config_jobs`
- `tikora_network_audit_events`

Migration 224 adds server-managed pairing-session and gateway request-nonce storage. All Network tables use RLS. Workspace membership policies protect user-visible reads. Pairing-session and nonce data are intentionally not directly readable by `anon` or `authenticated`; gateway enrollment and nonce operations are performed server-side.

The current production counts are zero workspaces, zero members, zero gateways and zero telemetry rows. No production test tenant or test gateway was created. The schema and Edge Functions are deployed, but a real user has not yet initialized a workspace or enrolled a computer.

Existing TIKORA application tables and user data are not rewritten by the Network migrations.

## Implemented data model

| Table | Purpose | Current boundary |
| --- | --- | --- |
| `tikora_network_workspaces` | Personal or team network-management scope | Creator references `public.profiles(id)`; private by default |
| `tikora_network_workspace_members` | Explicit member access and role | Unique workspace/user pair; roles owner, admin, operator, viewer |
| `tikora_network_gateways` | Paired gateway metadata and public device identity | Workspace-scoped; server-managed; no router passwords or private keys |
| `tikora_network_devices` | Device inventory | Workspace and gateway scoped; server-managed; no LAN discovery is currently populated |
| `tikora_network_telemetry` | Time-series measurements and health | Workspace and gateway scoped; signed host telemetry only |
| `tikora_network_config_jobs` | Auditable configuration/diagnostic job foundation | Workspace scoped; browser clients cannot mutate or execute jobs |
| `tikora_network_audit_events` | Operational audit history | Workspace scoped; owners/admins may read |
| Pairing-session storage | One-time bootstrap challenge and expiry | Server-managed; hash only; no browser table reads |
| Gateway request-nonce storage | Replay protection | Server-managed; no browser table reads |

## Authorization and row-level security

- Workspace read policies use `TO authenticated` plus explicit active workspace membership; authentication alone does not grant access.
- The helper `tikora_network_private.tikora_network_has_workspace_role` is in a non-public schema, uses a fixed empty search path, and is executable by authenticated users only for its narrow membership check.
- Workspace creation derives the owner from `auth.uid()`, validates the name, serializes duplicate-name checks, creates owner membership and writes a creation audit event transactionally.
- Pairing-code creation requires `auth.uid()` and an active workspace owner/admin/operator role, validates a SHA-256 code hash and bounded expiry, and enforces an active-session cap.
- Gateway revocation requires `auth.uid()` and workspace owner/admin role, locks the gateway row, marks it revoked and appends a single audit event. Repeated revocation is idempotent.
- These public RPCs run as `SECURITY DEFINER` to perform their narrow privileged transaction. The verified function definitions use an empty `search_path`, set `row_security=off` explicitly, check `auth.uid()` and enforce the workspace-role check. Anonymous execution is denied.
- Browser clients have SELECT-only access to the user-visible Network records; server-managed writes are performed by the backend/gateway data plane.
- Never use user-editable `user_metadata` for authorization. Use verified Auth identity and server-controlled membership records.

The current security-advisor output includes project-wide notices, including authenticated-callable security-definer RPCs and server-only RLS tables. These Network findings are expected for the deliberate RPC/table access pattern described above; the advisor output is not a claim of zero project-wide warnings.

## User/workspace API

Base URL:

`https://wqakxkumflxptmhwktoz.supabase.co/functions/v1/tikora-network-api`

The production function is active at version 12 with platform JWT verification enabled and independent Auth verification.

- `GET /health`, `GET /v1/status` — service health/status.
- `GET /v1/me` — verified Auth UUID.
- `GET /v1/workspaces` — workspaces visible through active membership RLS.
- `POST /v1/workspaces` — create a workspace and owner membership.
- `POST /v1/workspaces/{workspace_id}/pairing` — request a five-minute one-time pairing code; owner/admin/operator.
- `GET /v1/workspaces/{workspace_id}/gateways` — workspace gateway registry.
- `GET /v1/workspaces/{workspace_id}/devices` — workspace device registry.
- `GET /v1/workspaces/{workspace_id}/telemetry?limit=20&gateway_id={uuid}` — bounded workspace host telemetry read.
- `POST /v1/workspaces/{workspace_id}/gateways/{gateway_id}/revoke` — owner/admin gateway revocation, with audit record.

The API uses the caller's user bearer token and RLS for workspace reads. It does not expose a service-role key to the browser. Telemetry reads are limited to 1–100 records.

## Gateway data plane

Base URL:

`https://wqakxkumflxptmhwktoz.supabase.co/functions/v1/tikora-network-gateway`

The production function is active at version 5. Platform JWT verification is disabled for this function because its callers are enrolled agents, not human browser sessions; every request is instead restricted to the application-level Ed25519 request signature protocol.

Implemented routes:

- `POST /v1/pairing/claim` — exchange a live one-time code and public key for a challenge.
- `POST /v1/pairing/complete` — prove possession of the matching private key and activate gateway identity.
- `POST /v1/gateway/heartbeat` — signed heartbeat.
- `POST /v1/gateway/telemetry` — signed host/network telemetry snapshot.
- `OPTIONS` — CORS preflight for pinned TIKORA origins.

Signatures bind method, route, timestamp, fresh UUID nonce and SHA-256 body hash. The server rejects requests outside the accepted five-minute clock window, duplicate nonces, malformed or oversized payloads and revoked/inactive gateway identities. The publishable `apikey` header identifies the project; it is not treated as gateway authentication.

## Local agent

The local Node.js agent binds only to `127.0.0.1` and provides GET-only `/health`, `/api/v1/capabilities`, `/api/v1/interfaces` and `/api/v1/telemetry` endpoints. It does not accept remote shell or arbitrary command requests. Cloud sync is disabled by default and requires an explicit operator setting plus `npm run sync`.

On POSIX systems, the gateway-agent configuration directory is created with mode 0700 and the local identity file with mode 0600. The private Ed25519 key stays on the gateway computer.

## Implementation boundary and next acceptance gates

The current telemetry is host telemetry, not router WAN state, LAN-wide device discovery or packet capture. No enrolled gateway is currently in production, so production gateway/telemetry row counts are zero.

The following are not implemented:

- Arbitrary LAN client discovery and real device inventory ingestion.
- Router/modem WAN, routing, NAT or failover control.
- Wi-Fi/hotspot, guest network, mesh/extender or repeater administration.
- Managed switch, VLAN and PoE operations.
- Firewall, VPN, DHCP or DNS configuration changes.
- Vendor-specific adapters, remote config jobs, approval execution, rollback or automated backups.

Before network writes are introduced, each adapter must advertise a tested capability allowlist, support a preview with impact details, require explicit role-checked confirmation, use idempotent jobs, emit audit events, enforce deadlines and define a tested out-of-band recovery/rollback strategy.

Release acceptance still requires an authenticated production SSO browser round-trip and a physical gateway pairing/telemetry/revocation round-trip on an authorized computer. No production test workspace or gateway should be fabricated merely to make dashboard counts look populated.

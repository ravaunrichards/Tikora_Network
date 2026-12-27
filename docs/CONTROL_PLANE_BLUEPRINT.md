# Tikora Network authenticated control-plane blueprint

**Status:** workspace and registry foundation implemented; gateway enrollment, agent credentials, telemetry ingestion and hardware operations remain future work.

## Integration invariants

- Integrated TIKORA uses the existing Supabase project `wqakxkumflxptmhwktoz`, existing Auth users, existing `public.profiles.id` UUIDs, and the active TIKORA session.
- Do not create a second user table, signup/login flow, Supabase project, or independent identity provider.
- Standalone mode uses the same approved TIKORA identity configuration. The browser SSO handoff is not a substitute for API authorization.
- All control-plane APIs validate the Supabase access token server-side. Never trust a user ID, role, workspace ID, or capability supplied only by the browser.
- Workspace reads and writes use the existing user bearer token through PostgREST; database RLS and the authenticated role enforce workspace membership.
- No paid network-management API or hosted third-party network service is required by this architecture.

## Existing-schema inspection and migration state

The live TIKORA Supabase project is active and healthy. The canonical migration manifest contains 223 ordered migrations. The Network foundation migration is `223_Tikora_Network_Workspace_And_Gateway_Foundation.sql`, version `20261227230011`; that exact version is present in live Supabase migration history.

The migration created seven additive public tables:
- `tikora_network_workspaces`
- `tikora_network_workspace_members`
- `tikora_network_gateways`
- `tikora_network_devices`
- `tikora_network_telemetry`
- `tikora_network_config_jobs`
- `tikora_network_audit_events`

All seven tables have RLS enabled. The current tables contain no gateway/device/telemetry/job records; no hardware is enrolled. Existing TIKORA data and tables were not rewritten.

## Implemented data model

| Table | Purpose | Current boundary |
| --- | --- | --- |
| `tikora_network_workspaces` | Personal or team network-management scope | Creator references `public.profiles(id)`; private by default |
| `tikora_network_workspace_members` | Explicit member access and role | Unique workspace/user pair; roles owner, admin, operator, viewer |
| `tikora_network_gateways` | Paired gateway metadata and public device identity | Workspace-scoped; server-managed; no router passwords or private keys |
| `tikora_network_devices` | Device inventory | Workspace and gateway scoped; server-managed |
| `tikora_network_telemetry` | Time-series measurements and health | Workspace and gateway scoped; server-managed |
| `tikora_network_config_jobs` | Auditable configuration or diagnostic job records | Workspace scoped; browser clients cannot mutate jobs |
| `tikora_network_audit_events` | Operational audit history | Workspace scoped; application clients read only, owners/admins may read |

## Proposed future data model

The following tables are **not yet implemented** and must not be presented as deployed:
- `tikora_network_pairing_sessions`: short-lived, single-use enrollment challenge; store only a hash of the pairing secret.
- `tikora_network_gateway_credentials`: rotating agent credential verifier and lifecycle metadata; never return secrets to clients.
- `tikora_network_gateway_capabilities`: adapter-reported capability allowlist.

Use UUID primary keys, UTC timestamps, explicit foreign keys, uniqueness constraints for device identities within a gateway, and indexes matching workspace/gateway/time access patterns. Avoid storing unnecessary personal data, raw packet contents, passwords, or private keys.

## Authorization and row-level security

- RLS is enabled on all seven implemented public tables.
- Every read policy uses `TO authenticated` plus an explicit active workspace membership predicate; authentication alone is not authorization.
- The helper `tikora_network_private.tikora_network_has_workspace_role` is in a non-public schema, has a fixed empty search path and row security disabled for its narrowly scoped membership check, and is executable by authenticated users only. Anonymous schema usage and function execution are denied.
- Workspace creation is exposed through `public.tikora_network_create_workspace(text)`, executable by authenticated users only. It derives the owner from `auth.uid()`, validates the name, serializes duplicate-name checks, creates the workspace and owner membership, and writes a creation audit event in one transaction.
- Browser clients have SELECT-only grants on Network tables. Server-managed gateway, device, telemetry, job and audit writes are not granted to authenticated users.
- The audit table's read policy is restricted to workspace owners/admins.
- No write policies or client-side insert/update routes are enabled for gateway, device, telemetry, job or audit records.
- Never use user-editable `user_metadata` for authorization. Use verified Auth identity and server-controlled membership records.
- Privileged helper functions remain outside the exposed public schema and have restricted grants.

Live SQL smoke tests verified owner workspace creation, owner membership, audit creation, and that a second profile cannot read the first profile's workspace. These test transactions were rolled back. Supabase security checks reported no Network-specific findings.

## Implemented API

Base URL: `https://wqakxkumflxptmhwktoz.supabase.co/functions/v1/tikora-network-api`.

- `GET /v1/me`: verified Auth UUID only.
- `GET /v1/workspaces`: workspaces visible through membership RLS.
- `POST /v1/workspaces`: calls the scoped workspace-creation RPC.
- `GET /v1/workspaces/{workspace_id}/gateways`: workspace-scoped gateway registry metadata.
- `GET /v1/workspaces/{workspace_id}/devices`: workspace-scoped device registry metadata.

The Edge Function requires `verify_jwt=true`, independently verifies the bearer token with Supabase Auth, uses the same user bearer token for PostgREST calls, rejects unapproved origins, and does not use a service-role key in browser requests.

## Pairing protocol gates — not implemented

1. An authenticated workspace owner/admin requests a pairing session.
2. The API generates a cryptographically random, short-lived, single-use code; only a digest is persisted.
3. The local agent creates its own key pair in the OS-protected credential store and submits the public key plus proof of possession.
4. The API validates code digest, expiry, workspace membership, gateway policy, and proof of possession in one transaction.
5. The API issues a scoped, short-lived agent credential and records the event. Refresh/rotation uses replay protection and revocation.
6. The agent pins the API origin, rejects downgrade/untrusted origins, and stores no user access token.
7. The operator can inspect, rotate, suspend, and revoke gateways from the Network dashboard.

No pairing endpoint should be enabled until the authenticated API, transaction boundaries, rate limits, credential lifecycle, audit trail, and revocation checks are implemented and tested.

## Job safety contract

- Read-only host inspection is the only implemented agent mode.
- Future configuration requests must be represented as typed, allowlisted jobs, not arbitrary shell commands or arbitrary SQL.
- Each job requires a server-generated preview, impact summary, idempotency key, explicit confirmation by an authorized operator, audit event, execution deadline, and rollback/recovery plan.
- Firewall, WAN, DHCP, DNS, VLAN, and Wi-Fi security changes require an out-of-band recovery strategy before execution.
- The agent must advertise only capabilities it actually implements for the current OS, hardware, and adapter.
- Simulation results must be clearly labeled and never represented as live device state.

## Implementation sequence

1. Freeze and review this contract against the current TIKORA schema and migration directory. **Complete.**
2. Add API service contracts and tests for token verification, workspace membership, and role enforcement. **Workspace/API tests implemented; full live authenticated browser test pending.**
3. Create additive migration, apply RLS and verify policies. **Complete for the seven-table foundation.**
4. Implement authenticated read APIs and gateway registry metadata. **Complete; gateway enrollment itself is not.**
5. Implement pairing with single-use challenge and credential rotation. **Pending.**
6. Add supported device adapters and read-only inventory/telemetry ingestion. **Pending.**
7. Add configuration jobs only after per-adapter validation, confirmation, audit, and rollback tests pass. **Pending.**

## Current implementation boundary

The standalone dashboard and loopback-only read-only agent exist. The portal can explicitly inspect the browser host's interfaces and supported host telemetry from `127.0.0.1:47831`; it does not upload those results to the cloud. The agent does not discover arbitrary LAN clients, pair with the cloud control plane, inspect packets, change network configuration, modify firewall/routes, or enable hotspots. The TIKORA SSO handoff is a browser-session bridge; workspace authorization is implemented, but authenticated pairing and remote agent relay are not.

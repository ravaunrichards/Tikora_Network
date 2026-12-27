# Tikora Network authenticated control-plane blueprint

**Status:** design specification only. No database objects, pairing endpoints, device credentials, or router write operations are deployed by this document.

## Integration invariants

- Integrated TIKORA uses the existing Supabase project `wqakxkumflxptmhwktoz`, existing Auth users, existing `public.profiles.id` UUIDs, and the active TIKORA session.
- Do not create a second user table, signup/login flow, Supabase project, or independent identity provider.
- Standalone mode must use the same approved TIKORA identity configuration. The browser SSO handoff is not a substitute for API authorization.
- All control-plane APIs validate the Supabase access token server-side. Never trust a user ID, role, workspace ID, or capability supplied only by the browser.
- No paid network-management API or hosted third-party network service is required by this architecture.

## Existing-schema inspection

The live Tikora Supabase project is active and healthy. Its latest recorded migration at inspection time is `210_Tikora_Modes_And_Routines`. The existing `public.profiles` table uses UUID `id` values and contains profile fields; there were no existing public tables named for Network, gateways, or network devices. The project already contains many application migrations, so Network schema work must be additive and must not renumber or rewrite existing migration history.

## Proposed additive data model

Names below are reserved design proposals, not existing tables.

| Proposed table | Purpose | Required ownership boundary |
| --- | --- | --- |
| `tikora_network_workspaces` | Personal or team network-management scope | Creator references `public.profiles(id)`; personal workspace is private by default |
| `tikora_network_workspace_members` | Explicit member access and role | Unique workspace/user pair; roles limited to owner, admin, operator, viewer |
| `tikora_network_gateways` | Paired gateway metadata and public device identity | Workspace-scoped; public key fingerprint only; never store router passwords |
| `tikora_network_pairing_sessions` | Short-lived one-time enrollment challenge | Workspace-scoped, single-use, expiry enforced server-side; store only a hash of the pairing secret |
| `tikora_network_gateway_credentials` | Rotating agent credential metadata | Store verifier/hash and lifecycle timestamps; never return verifier or secret to clients |
| `tikora_network_gateway_capabilities` | Adapter-reported supported operations | Gateway-scoped; server validates capability allowlist before any operation |
| `tikora_network_devices` | Discovered device inventory | Workspace and gateway scoped; least-data collection, private by default |
| `tikora_network_telemetry` | Time-series measurements and health | Workspace and gateway scoped; retention and sampling limits required |
| `tikora_network_jobs` | Validated configuration or diagnostic jobs | Workspace scoped; draft/preview/confirmed/running/succeeded/failed/cancelled lifecycle |
| `tikora_network_audit_events` | Immutable security and operator audit trail | Workspace scoped; append-only for application roles |

Use UUID primary keys, UTC timestamps, explicit foreign keys, uniqueness constraints for device identities within a gateway, and indexes matching workspace/gateway/time access patterns. Avoid storing unnecessary personal data, raw packet contents, passwords, or private keys.

## Authorization and row-level security

- Enable RLS on every new table in the exposed `public` schema.
- Use `TO authenticated` plus an explicit membership/ownership predicate; authentication alone is not authorization.
- Read policies permit only members of the owning workspace, with viewer/operator/admin/owner restrictions enforced by role.
- Write policies must use both `USING` and `WITH CHECK`; users cannot move rows to another workspace or reassign ownership.
- Pairing completion, credential rotation/revocation, job confirmation, and audit insertion are server-controlled operations. Do not grant clients direct write access to credential or audit internals.
- Never use user-editable `user_metadata` for authorization. Use verified Auth identity and server-controlled membership records.
- Avoid `SECURITY DEFINER` functions unless a separately reviewed, narrowly scoped need is proven. Keep privileged functions outside exposed schemas and restrict execution grants.

## Pairing protocol gates

1. An authenticated workspace owner/admin requests a pairing session.
2. The API generates a cryptographically random, short-lived, single-use code; only a digest is persisted.
3. The local agent creates its own key pair in the OS-protected credential store and submits the public key plus proof of possession.
4. The API validates code digest, expiry, workspace membership, gateway policy, and proof of possession in one transaction.
5. The API issues a scoped, short-lived agent credential and records the event. Refresh/rotation uses replay protection and revocation.
6. The agent pins the API origin, rejects downgrade/untrusted origins, and stores no user access token.
7. The operator can inspect, rotate, suspend, and revoke gateways from the Network dashboard.

No pairing endpoint should be enabled until the authenticated API, transaction boundaries, rate limits, credential lifecycle, audit trail, and revocation checks are implemented and tested.

## Job safety contract

- Read-only discovery is the only implemented agent mode at this milestone.
- Future configuration requests must be represented as typed, allowlisted jobs, not arbitrary shell commands or arbitrary SQL.
- Each job requires a server-generated preview, impact summary, idempotency key, explicit confirmation by an authorized operator, audit event, execution deadline, and rollback/recovery plan.
- Firewall, WAN, DHCP, DNS, VLAN, and Wi-Fi security changes require an out-of-band recovery strategy before execution.
- The agent must advertise only capabilities it actually implements for the current OS, hardware, and adapter.
- Simulation results must be clearly labeled and never represented as live device state.

## Implementation sequence

1. Freeze and review this contract against the current TIKORA schema and migration directory.
2. Add API service contracts and tests for token verification, workspace membership, and role enforcement.
3. Create additive migrations only after local/remote migration histories are reconciled; apply RLS and verify policies.
4. Implement authenticated read APIs and gateway registration metadata.
5. Implement pairing with single-use challenge and credential rotation.
6. Add supported device adapters and read-only inventory/telemetry.
7. Add configuration jobs only after per-adapter validation, confirmation, audit, and rollback tests pass.

## Current implementation boundary

The standalone dashboard and loopback-only read-only agent exist. The agent currently exposes health, capabilities, local interface inventory, and host telemetry. It does not discover arbitrary LAN clients, pair with the control plane, inspect packets, change network configuration, modify firewall/routes, or enable hotspots. The TIKORA SSO handoff is a browser-session bridge; authenticated Network API authorization remains future work.

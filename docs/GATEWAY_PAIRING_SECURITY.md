# Tikora Network gateway pairing and request security

**Status:** pairing, signed gateway heartbeat/telemetry, replay protection and owner/admin revocation are implemented and deployed. A physical gateway round-trip against production remains an external acceptance test.

## Trust boundaries

- The browser is an untrusted client from the local agent's perspective. Origin checks and CORS are defense-in-depth, not authentication.
- The TIKORA browser's user access token is used only by the authenticated user/workspace API. It is never sent to the local gateway agent.
- A pairing code is a bootstrap credential, not a durable device credential.
- The local agent binds its HTTP listener to `127.0.0.1` and exposes GET-only read endpoints. It does not accept remote commands or network-configuration writes.
- The gateway private key is generated and retained on the gateway computer. Only the public key/fingerprint is registered with TIKORA.
- A valid pairing code or project publishable key does not, by itself, authenticate later gateway requests.

## Deployed enrollment flow

1. A signed-in TIKORA user requests a pairing code through the authenticated `tikora-network-api`.
2. The API verifies the user's Supabase session and requires an active workspace role of owner, admin or operator.
3. The server generates a one-time pairing code with a five-minute expiry. Only its SHA-256 hash is stored in the pairing-session table; the clear code is returned once to the authenticated client.
4. The local agent generates an Ed25519 identity locally. The pairing CLI does not silently overwrite an existing identity.
5. The agent submits the pairing code and public key to the gateway data plane's pairing-claim route. The service checks expiry and single-use state and returns a challenge.
6. The agent signs the challenge with the matching local private key. Pairing completion verifies proof of possession and binds the public key to the gateway identity.
7. The TIKORA workspace can list the registered gateway and its latest telemetry. Owners and admins can revoke a gateway from the workspace UI.

## Signed gateway request protocol

The gateway data-plane Edge Function is intentionally deployed with platform JWT verification disabled because its callers are gateway agents rather than human browser sessions. Every gateway operation must instead pass the application-level request authentication. The protocol binds a signature to the HTTP method, route, timestamp, fresh UUID nonce and SHA-256 request-body hash.

- Ed25519 signature verification proves possession of the registered gateway private key.
- Requests outside the accepted five-minute clock window are rejected.
- A database nonce ledger rejects replayed requests.
- The gateway must be active and not revoked.
- Pairing, heartbeat and telemetry payload sizes and supported shapes are bounded.
- The Supabase service secret is used only inside the Edge Function runtime; it is never returned to the agent.
- The gateway's publishable/anon `apikey` identifies the Supabase project but is not treated as a secret or as gateway authentication.

The separate user/workspace API remains protected by platform `verify_jwt=true` and independent Supabase Auth verification.

## Storage and database controls

- Migration 223 creates the additive workspace, member, gateway, device, telemetry, configuration-job and audit foundation.
- Migration 224 creates the pairing-session and replay-nonce storage.
- Migration 226 adds owner/admin gateway revocation and its audit record.
- Pairing-session and nonce tables have RLS enabled and no direct `anon` or `authenticated` table read access; server-side service execution owns those operations.
- Workspace registry and telemetry reads are protected by RLS and active workspace membership.
- Browser roles cannot directly insert/update gateway, device, telemetry, configuration-job or audit records.
- The pairing-session creation RPC uses an empty `search_path`, checks `auth.uid()`, validates the code hash and bounded expiry, enforces the owner/admin/operator workspace role and limits active requests per workspace.
- Workspace creation and revocation RPCs use an empty `search_path`, require an authenticated UID and enforce their respective authorization checks. Anonymous execution is denied.
- Revocation is idempotent, records an audit event and preserves telemetry/audit history.

The Supabase security advisor marks authenticated-callable Network RPCs as `SECURITY DEFINER` findings. Those RPCs intentionally require elevated privileges for their narrow transaction, and their function bodies were checked for explicit UID and workspace-role enforcement. The advisor also notes the absence of client-facing RLS policies on pairing/nonce tables; those tables are server-only by design and remain unreadable to browser roles. These notices should be reviewed again if function bodies, grants or table access change.

## Local agent operation

The local agent provides loopback-only GET routes:

- `GET /health`
- `GET /api/v1/capabilities`
- `GET /api/v1/interfaces`
- `GET /api/v1/telemetry`

On POSIX systems the agent's local configuration directory is created with mode 0700 and its identity file with mode 0600. Cloud sync is off by default. The operator must set `TIKORA_NETWORK_CLOUD_SYNC=true` and explicitly run `npm run sync`. The local service does not receive a TIKORA access token or Supabase secret.

## Revocation and response

Workspace owners/admins can revoke a registered gateway through the authenticated user API. A revoked identity is rejected by the gateway data plane on subsequent signed heartbeat/telemetry requests. Revocation does not delete the workspace, device history, telemetry or audit records.

If a gateway computer is lost or compromised:

1. Revoke its gateway from the TIKORA workspace.
2. Treat the local private key as compromised and do not reuse that identity.
3. Preserve the audit/telemetry history for investigation.
4. Re-enroll a replacement gateway with a new local identity after the host is secured.

## Not implemented

- General-purpose remote shell or arbitrary command execution.
- LAN-wide discovery of devices behind the router.
- Router/modem WAN configuration or traffic control.
- Wi-Fi/hotspot, VLAN, DHCP, DNS, firewall, NAT, VPN or routing writes.
- Vendor hardware adapters, config preview, rollback or automated backup execution.
- A real production device pairing/telemetry acceptance test; no gateway is currently enrolled.

These limitations are intentional release boundaries. They must not be presented as deployed capabilities.

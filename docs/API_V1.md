# Tikora Network API v1

This release has two distinct API surfaces:

1. **User/workspace API:** authenticated Supabase Edge Function `tikora-network-api`.
2. **Gateway data plane:** signed server-to-server Supabase Edge Function `tikora-network-gateway`.

They share the existing TIKORA Supabase project. The gateway agent never receives a Supabase service-role/secret key or the user's TIKORA access token.

## Production release status

As of 2026-12-27:

- `tikora-network-api` is active at version 12 with `verify_jwt=true`.
- `tikora-network-gateway` is active at version 5 with `verify_jwt=false` because the caller is an enrolled gateway agent; application-level Ed25519 request verification is mandatory.
- Migrations 223, 224 and 226 are applied in the production project; canonical migration sequence is 226.
- No production workspace or gateway is enrolled yet. A physical gateway pairing/telemetry acceptance test remains outstanding.

## User and workspace API

Base URL:

`https://wqakxkumflxptmhwktoz.supabase.co/functions/v1/tikora-network-api`

### Authentication

- Send the signed-in TIKORA user's access token as `Authorization: Bearer <access-token>`.
- Send the project's public publishable/anon key in the `apikey` header.
- The Edge Function has `verify_jwt=true` and independently checks the user through the existing Supabase Auth `/auth/v1/user` endpoint.
- Workspace reads and writes use the caller's existing bearer token, with PostgreSQL RLS and workspace-role checks enforcing access.
- Never send a Supabase service-role/secret key from a browser or gateway.
- Tokens are not accepted in URLs, query parameters or request bodies.

### Routes

| Method | Route | Purpose |
| --- | --- | --- |
| GET | `/health`, `/v1/status` | Service health/status |
| GET | `/v1/me` | Return only the verified Auth user UUID |
| GET | `/v1/workspaces` | List workspaces visible through membership RLS |
| POST | `/v1/workspaces` | Create a private workspace and owner membership |
| POST | `/v1/workspaces/{workspace_id}/pairing` | Create a five-minute, single-use gateway pairing code |
| GET | `/v1/workspaces/{workspace_id}/gateways` | Read workspace gateway registry metadata |
| GET | `/v1/workspaces/{workspace_id}/devices` | Read workspace device registry metadata |
| GET | `/v1/workspaces/{workspace_id}/telemetry?limit=20&gateway_id={uuid}` | Read latest workspace host telemetry (optional gateway filter) |
| POST | `/v1/workspaces/{workspace_id}/gateways/{gateway_id}/revoke` | Revoke a gateway (owner/admin only); writes an audit event |

Workspace creation is a transactional database RPC and writes an audit event. Pairing-code creation is restricted to active workspace owners, admins and operators; the database stores only a SHA-256 hash of the one-time code. The clear code is returned once to the authenticated client and expires after five minutes. Workspace and registry reads are scoped to active workspace members.

Gateway revocation is restricted to workspace owners/admins. It locks the selected gateway row, changes its status to revoked, stamps revocation metadata and writes a `gateway.revoked` audit event. A repeated revoke is idempotent and does not write duplicate events. Revocation does not erase gateway telemetry or audit history.

Browser clients cannot directly insert/update gateway, device, telemetry, configuration-job or audit records.

The telemetry route is GET-only, defaults to the latest 20 snapshots and accepts a bounded `limit` from 1 to 100. The optional `gateway_id` filter must be a UUID. It uses the caller's existing bearer token on the Supabase REST request, so the database telemetry member-read RLS policy remains the authorization boundary. Results are newest first and include timestamp and host/network payload. This is read-only host telemetry, not router WAN throughput or full LAN device discovery.

## Gateway data plane

Base URL:

`https://wqakxkumflxptmhwktoz.supabase.co/functions/v1/tikora-network-gateway`

The gateway Edge Function has platform JWT verification disabled because its callers are paired gateway agents, not human browser sessions. Every operation is restricted to POST/OPTIONS and uses the following controls:

- A public publishable/anon key in `apikey` identifies the Supabase project; it is not a secret or gateway credential.
- Pairing claim requires a valid, unexpired, unused one-time code and an Ed25519 public key.
- Pairing completion verifies a challenge signed by the matching Ed25519 private key.
- The private key remains on the gateway computer; only its public key and fingerprint are stored by TIKORA.
- Gateway heartbeat and telemetry require an Ed25519 signature over the method, route, timestamp, fresh UUID nonce and SHA-256 body hash.
- Requests outside the five-minute clock window are rejected. A database nonce ledger rejects replayed requests.
- Revoked or inactive gateway identities are rejected.
- Pairing and telemetry request bodies are bounded; telemetry is accepted only for the supported host/network payload shape.
- The server-side Supabase secret is read only inside the Edge Function runtime and is never returned to the agent.

### Gateway routes

| Method | Route | Purpose |
| --- | --- | --- |
| POST | `/v1/pairing/claim` | Exchange the one-time code and gateway public key for a short-lived challenge |
| POST | `/v1/pairing/complete` | Verify proof of private-key possession and activate the gateway |
| POST | `/v1/gateway/heartbeat` | Record a signed gateway heartbeat |
| POST | `/v1/gateway/telemetry` | Accept a signed host/network telemetry snapshot |
| OPTIONS | Any route | CORS preflight for approved TIKORA origins |

## Gateway agent setup

Requirements: Node.js 20 or newer, a computer you own or are authorized to administer, the public Supabase publishable/anon key and the deployed gateway Edge Function URL.

Configure public settings only:

```sh
export TIKORA_NETWORK_PUBLISHABLE_KEY='your-public-supabase-publishable-key'
export TIKORA_NETWORK_GATEWAY_URL='https://YOUR_PROJECT.supabase.co/functions/v1/tikora-network-gateway'
```

Request a pairing code inside the signed-in TIKORA Network workspace, then run from the gateway-agent directory:

```sh
npm run pair
```

The pairing CLI generates a local Ed25519 key pair and does not overwrite an existing gateway identity. On POSIX systems it creates the configuration directory with mode 0700 and identity file with mode 0600. On other operating systems, keep the user-profile directory restricted to the authorized operating-system account.

Cloud sync is off by default. To send one heartbeat and one telemetry snapshot:

```sh
export TIKORA_NETWORK_CLOUD_SYNC=true
npm run sync
```

## Privacy and operational boundary

The gateway sends host-level telemetry, not packet captures or user browsing data. The current snapshot includes host platform, architecture, uptime, load averages, memory totals and, on Linux, cumulative interface counters. It does not include router WAN state or every device connected behind the router.

There is no LAN scanning, packet capture, modem/router login, Wi-Fi/hotspot administration, firewall mutation, route/DHCP/DNS/VLAN change, WAN failover, configuration-job execution or remote shell. A paired gateway is a verified, read-only telemetry source, not a remote-control backdoor.

The database includes a server-managed device registry, telemetry history, configuration-job foundation and audit records. The current agent writes gateway heartbeats and host telemetry only; it does not populate LAN device inventory or execute configuration jobs.

## Release verification and operational acceptance

- Production migration history contains the pairing and nonce migration 224 and revocation migration 226.
- The user/workspace and gateway Edge Functions are active at the versions stated above.
- Standalone gateway-agent CI passed on the deployed standalone commit.
- TIKORA CI and Android/site delivery passed on the deployed TIKORA commit.
- 29 gateway revocation authorization/idempotency pgTAP assertions passed in a disposable database.
- Production workspace, member, gateway and telemetry row counts are currently zero; no fabricated test workspace was created.
- Complete an authenticated production SSO handoff and real gateway pairing/signed telemetry/revocation round-trip on a computer the operator owns or is authorized to administer before claiming field operation.
- Test supported router/access-point adapters separately before implementing configuration writes. Such work requires capability allowlists, validated preview, explicit authorization, idempotency, audit events, deadlines and rollback.

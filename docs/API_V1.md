# Tikora Network API v1

This release has two distinct API surfaces:

1. **User/workspace API:** the authenticated Supabase Edge Function `tikora-network-api`.
2. **Gateway data plane:** the signed, server-to-server Supabase Edge Function `tikora-network-gateway`.

They share the existing TIKORA Supabase project. The gateway agent never receives a Supabase service-role or secret key, and does not receive the user's TIKORA access token.

## User and workspace API

Base URL:

`https://wqakxkumflxptmhwktoz.supabase.co/functions/v1/tikora-network-api`

### Authentication

- Send the signed-in TIKORA user's access token as `Authorization: Bearer <access-token>`.
- Send the project's public publishable/anon key in the `apikey` header.
- The Edge Function has `verify_jwt=true` and independently checks the user through the existing Supabase Auth `/auth/v1/user` endpoint.
- Workspace reads and writes use the caller's existing bearer token, with PostgreSQL RLS and workspace-role checks enforcing access.
- Never send a Supabase service-role/secret key from a browser or gateway.
- Tokens are not accepted in URLs, query parameters, or request bodies.

### Routes

| Method | Route | Purpose |
| --- | --- | --- |
| GET | `/health`, `/v1/status` | Authenticated service status |
| GET | `/v1/me` | Return only the verified Auth user UUID |
| GET | `/v1/workspaces` | List workspaces visible through membership RLS |
| POST | `/v1/workspaces` | Create a private workspace and owner membership |
| POST | `/v1/workspaces/{workspace_id}/pairing` | Create a five-minute, single-use gateway pairing code |
| GET | `/v1/workspaces/{workspace_id}/gateways` | Read workspace gateway registry metadata |
| GET | `/v1/workspaces/{workspace_id}/devices` | Read workspace device registry metadata |
| GET | `/v1/workspaces/{workspace_id}/telemetry?limit=20&gateway_id=<uuid>` | Read the latest workspace host-telemetry snapshots through caller RLS (optional gateway filter) |
| OPTIONS | Any route | CORS preflight for pinned TIKORA origins |

Workspace creation is a transactional database RPC and writes an audit event. Pairing-code creation is restricted to workspace owners, admins and operators; the database stores only a SHA-256 hash of the one-time code. The code is returned once to the authenticated client and expires after five minutes.

Workspace and registry reads are scoped to active workspace members. Browser clients cannot directly insert or update gateway, telemetry, configuration-job or audit records.

The telemetry route is GET-only, defaults to the latest 20 snapshots, and accepts a bounded `limit` from 1 to 100. The optional `gateway_id` filter must be a UUID. It uses the caller's existing bearer token on the Supabase REST request, so the database telemetry member-read RLS policy remains the authorization boundary; the browser is never given the service-role key. Results are ordered newest first and include the timestamp and host/network payload. This is read-only host telemetry, not router WAN throughput or full LAN device discovery.

## Gateway data plane

Base URL:

`https://wqakxkumflxptmhwktoz.supabase.co/functions/v1/tikora-network-gateway`

The gateway Edge Function has platform JWT verification disabled because its callers are the paired gateway agent, not a human browser session. Every operation is restricted to POST/OPTIONS and uses one of the following controls:

- A public publishable/anon key in `apikey` identifies the Supabase project; it is not a secret.
- Pairing claim requires a valid, unexpired, unused 43-character one-time code and an Ed25519 public key.
- Pairing completion verifies a 32-byte server challenge signed by the matching Ed25519 private key.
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
| OPTIONS | Any route | CORS preflight for the pinned TIKORA origins |

The gateway agent sends telemetry only when the operator explicitly enables cloud sync with `TIKORA_NETWORK_CLOUD_SYNC=true` and runs `npm run sync`. The local HTTP service remains loopback-only and GET-only.

## Gateway agent setup

Requirements: Node.js 20 or newer, a computer you own or are authorized to administer, the public Supabase publishable/anon key, and the deployed gateway Edge Function URL.

Configure the public settings (never a secret key):

```sh
export TIKORA_NETWORK_PUBLISHABLE_KEY='your-public-supabase-publishable-key'
export TIKORA_NETWORK_GATEWAY_URL='https://YOUR_PROJECT.supabase.co/functions/v1/tikora-network-gateway'
```

Request a pairing code inside the signed-in TIKORA Network workspace, then run:

```sh
npm run pair
```

The pairing CLI generates a local Ed25519 key pair and does not overwrite an existing gateway identity. On POSIX systems it creates the configuration directory with mode 0700 and the identity file with mode 0600. On other operating systems, keep the user-profile directory restricted to the authorized operating-system account.

Cloud sync is off by default. To send one heartbeat and one telemetry snapshot:

```sh
export TIKORA_NETWORK_CLOUD_SYNC=true
npm run sync
```

## Privacy and operational boundary

The gateway sends host-level telemetry, not packet captures or user browsing data. The current snapshot includes host platform, architecture, uptime, load averages, memory totals and, on Linux, cumulative interface counters. It does not include a router's WAN state or every device connected behind the router.

There is no LAN scanning, packet capture, modem/router login, Wi-Fi/hotspot administration, firewall mutation, route/DHCP/DNS/VLAN change, WAN failover, configuration job execution or remote shell. A paired gateway is a verified, read-only telemetry source, not a remote-control backdoor.

The database includes a server-managed device registry, telemetry history, configuration-job foundation and audit records. This agent currently writes gateway heartbeats and host telemetry only; it does not populate LAN device inventory or execute configuration jobs.

## Release and verification requirements

- Confirm the production migration history contains `224_Tikora_Network_Secure_Gateway_Pairing.sql` before enabling pairing and cloud sync in production. The migration creates the one-time pairing-session and replay-nonce tables, keeps them inaccessible to `anon` and `authenticated`, and grants table access only to `service_role`.
- Verify the `tikora-network-api` and `tikora-network-gateway` Edge Functions are active in the existing TIKORA Supabase project.
- Run the standalone gateway-agent tests and the TIKORA disposable-database pgTAP security suites.
- Complete a real pairing and telemetry round trip with an authorized computer before claiming field operation.
- Test supported router/access-point adapters separately before implementing any configuration-write capability. Such work requires capability allowlists, a validated preview, explicit authorization, idempotency, audit events, deadlines and rollback.

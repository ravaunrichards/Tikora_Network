# Tikora Network API v1

The current API release provides authenticated TIKORA identity, workspace creation/listing, and workspace-scoped read access to gateway and device registry metadata. It is deployed as the Supabase Edge Function `tikora-network-api` in the existing TIKORA Supabase project.

## Base URL

`https://wqakxkumflxptmhwktoz.supabase.co/functions/v1/tikora-network-api`

## Authentication

- Send the existing signed-in TIKORA user's Supabase access token as `Authorization: Bearer <access-token>`.
- Send the project's public publishable key in the `apikey` header.
- The Edge Function platform has `verify_jwt=true`; requests without a valid user JWT are rejected before the handler runs.
- The handler also calls the existing project's Auth `/auth/v1/user` endpoint to verify the current user, rather than trusting a user ID supplied by the browser.
- Workspace reads and writes are forwarded to Supabase PostgREST using the same user bearer token. PostgreSQL RLS and the authenticated role determine which workspace rows the caller can access.
- Never send the Supabase service-role/secret key from a browser or gateway.
- No token is accepted in a URL, query parameter, cookie, or request body.

## Routes

| Method | Route | Purpose |
| --- | --- | --- |
| GET | `/health` | Authenticated service health |
| GET | `/v1/status` | Authenticated API version and mode |
| GET | `/v1/me` | Return only the verified Auth user UUID |
| GET | `/v1/workspaces` | List workspaces visible through membership RLS |
| POST | `/v1/workspaces` | Create a workspace through the scoped database RPC |
| GET | `/v1/workspaces/{workspace_id}/gateways` | List workspace gateway registry metadata |
| GET | `/v1/workspaces/{workspace_id}/devices` | List workspace device registry metadata |
| OPTIONS | Any route | CORS preflight for pinned TIKORA origins |

The workspace-creation endpoint accepts only a JSON object with a `name` string (3–80 characters). It calls `tikora_network_create_workspace`, which creates the owner membership and audit event in one database transaction. Duplicate names for the same owner return a conflict response.

Workspace and gateway/device list endpoints use the caller's existing access token, and their SQL policies restrict rows to active workspace members. The audit event table is readable only by workspace owners and admins. Browser clients cannot directly insert or update gateway, device, telemetry, configuration-job, or audit records.

## Response and privacy

`GET /v1/me` returns:

```json
{
  "authenticated": true,
  "user": {
    "id": "verified-supabase-auth-user-uuid"
  }
}
```

The identity endpoint deliberately omits email, user metadata, app metadata, session tokens, and refresh tokens. It does not accept a browser-supplied user ID.

Responses use `Cache-Control: no-store`, `X-Content-Type-Options: nosniff`, and `Referrer-Policy: no-referrer`. Browser CORS is limited to the active TIKORA frontend, the standalone Tikora Network origin, and local development origins. The API accepts only GET, POST and OPTIONS; other methods are rejected.

## Current limitations

- Workspace creation and membership bootstrap are implemented; member invitations, role changes, and workspace administration are not yet implemented.
- Gateway, device, telemetry, configuration-job, and audit tables exist with RLS, but there is no secure gateway enrollment or pairing flow. Registry tables remain empty until server-managed enrollment exists.
- The device list endpoint reads existing server-managed records; the current local agent does not upload device inventory.
- Telemetry ingestion, gateway credential issuance/rotation/revocation, and job execution are not enabled.
- No router, firewall, hotspot, DHCP, DNS, VLAN, WAN, or Wi-Fi configuration operation exists.
- A valid TIKORA session and workspace membership do not by themselves authorize physical router changes.

## Next release gates

1. Implement short-lived, single-use pairing challenges and signed device-key proof of possession.
2. Add server-managed gateway credentials with rotation, revocation, replay protection and rate limits.
3. Bind each gateway to a workspace and enforce capability allowlists on every agent request.
4. Implement authenticated read-only inventory and telemetry ingestion with bounded payloads and retention.
5. Add operator-reviewed configuration jobs only after preview, explicit confirmation, idempotency, audit, deadlines and rollback safeguards.
6. Test against supported physical router/access-point hardware before enabling any write capability.

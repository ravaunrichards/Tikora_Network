# Tikora Network API v1

The first API release is an authenticated, read-only identity and service-status foundation deployed as the Supabase Edge Function `tikora-network-api` in the existing TIKORA Supabase project.

## Base URL

`https://wqakxkumflxptmhwktoz.supabase.co/functions/v1/tikora-network-api`

## Authentication

- Send the existing signed-in TIKORA user's Supabase access token as `Authorization: Bearer <access-token>`.
- Send the project's public publishable key in the `apikey` header.
- The Edge Function platform has `verify_jwt=true`; requests without a valid user JWT are rejected before the handler runs.
- The handler also calls the existing project's Auth `/auth/v1/user` endpoint to verify the current user, rather than trusting a user ID supplied by the browser.
- Never send the Supabase service-role/secret key from a browser or gateway.
- No token is accepted in a URL, query parameter, cookie, or request body.

## Routes

| Method | Route | Purpose |
| --- | --- | --- |
| GET | `/health` | Authenticated service health |
| GET | `/v1/status` | Authenticated API version and mode |
| GET | `/v1/me` | Return only the verified Auth user UUID |
| OPTIONS | Any route | CORS preflight for pinned TIKORA origins |

All other methods are rejected. Unknown routes return `404 route_not_found`.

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

The endpoint deliberately omits email, user metadata, app metadata, session tokens, and refresh tokens. It does not accept a browser-supplied user ID.

Responses use `Cache-Control: no-store` and `X-Content-Type-Options: nosniff`. Browser CORS is limited to the active TIKORA frontend, the standalone Tikora Network origin, and local development origins.

## Current limitations

- Workspace, member, gateway, pairing, device inventory, telemetry, jobs and audit tables are not yet created.
- No router, firewall, hotspot, DHCP, DNS, VLAN, WAN, or Wi-Fi configuration operation exists.
- The API does not yet grant a user a workspace role or gateway capability.
- A successful `/v1/me` response proves only that the presented TIKORA session is valid; it is not permission to administer a network.

## Next release gates

1. Additive workspace and membership schema with RLS.
2. Server-side membership/role checks on every workspace resource.
3. Gateway registration and one-time pairing with proof of possession.
4. Credential rotation, revocation and immutable audit records.
5. Read-only gateway inventory and telemetry APIs.
6. Configuration jobs only after preview, confirmation, idempotency and rollback safeguards.

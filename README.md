# Tikora Network

Tikora Network is TIKORA's network observability and management control plane. It is delivered as a standalone web portal and as a full-page feature inside TIKORA, using the existing TIKORA identity and Supabase project.

**Verification date:** 2026-12-27

## Product boundary

A browser dashboard cannot turn itself into a modem, router, Wi-Fi access point, repeater, Ethernet switch or radio transmitter. Real network operations require a trusted local gateway agent and/or a supported router, modem, switch, access point, operating-system networking API or vendor API, plus authorization to administer that equipment.

The current release provides secure workspace management, gateway enrollment, signed gateway heartbeat and host-telemetry ingestion, workspace-scoped telemetry reads, and owner/admin gateway revocation. It does **not** yet provide full router administration or LAN-wide device discovery.

## Implemented and deployed

- Standalone Network portal and full-page TIKORA feature, sharing the existing TIKORA Supabase Auth identity. No second account system or password is created.
- Authenticated user/workspace API with server-side Auth verification, workspace membership enforcement and database RLS.
- Workspace creation with owner membership and audit event committed transactionally.
- Five-minute, single-use pairing code for a workspace gateway.
- Local Ed25519 gateway identity and proof-of-possession enrollment. The private key remains on the gateway computer.
- Signed gateway heartbeat and host-telemetry requests. The gateway data plane verifies the Ed25519 signature, request timestamp, fresh nonce and body hash; replayed or revoked gateway requests are rejected.
- Host telemetry ingestion and a workspace telemetry-read API/UI, including bounded reads and optional gateway filtering.
- Owner/admin gateway revocation with an audit event and idempotent repeated requests.
- Local Node.js agent with loopback-only GET endpoints for health, capabilities, interface inventory and supported host telemetry. Cloud upload is opt-in and off by default.

The gateway agent reports host information, not a complete view of the router or every device behind it. On Linux it can read cumulative interface counters from `/proc/net/dev`; other platform/interface capabilities depend on the host implementation. Cloud sync requires the operator to enable `TIKORA_NETWORK_CLOUD_SYNC=true` and run `npm run sync`.

## Production release verification

| Component | Verified state |
| --- | --- |
| Standalone portal | Render service `tikora-network` reports live on commit `38fdc330e35abcf0179d21b1e5dde8a974f0045a` |
| TIKORA frontend | Render reports live on commit `af7d25b6d3f4f14d273fc829750353e5d496f609` |
| TIKORA backend | Render reports live on the same TIKORA commit |
| User/workspace Edge Function | `tikora-network-api`, active v12, `verify_jwt=true` |
| Gateway data-plane Edge Function | `tikora-network-gateway`, active v5; gateway authentication is Ed25519 request signing rather than a human Supabase JWT |
| Database | Canonical migrations through sequence 226 are present; Network migrations 223, 224 and 226 are applied |
| Standalone CI | Gateway Agent workflow run 35 passed on the deployed portal commit |
| TIKORA CI | Workflow run 3664 passed on the deployed TIKORA commit |
| TIKORA Android/site delivery | Workflow run 3047 passed on the deployed TIKORA commit |
| Gateway authorization tests | 29 pgTAP assertions passed in a disposable database, including owner/admin revocation, non-member denial and idempotency |

Deployment and CI links:

- Standalone portal: https://tikora-network.onrender.com
- TIKORA frontend: https://tikora-frontend-v2-tgs5.onrender.com
- TIKORA backend: https://tikora-backend-v2-tgs5.onrender.com
- Standalone CI run: https://github.com/ravaunrichards/Tikora_Network/actions/runs/52175779592
- TIKORA CI run: https://github.com/ravaunrichards/Tikora/actions/runs/52178189160
- Android/site delivery run: https://github.com/ravaunrichards/Tikora/actions/runs/52178189188
- TIKORA telemetry PR: https://github.com/ravaunrichards/Tikora/pull/638
- TIKORA gateway revocation PR: https://github.com/ravaunrichards/Tikora/pull/639

The Render dashboard is the authoritative place to review deploy events and runtime logs. A service being marked live and a green CI run are not a substitute for a physical gateway test.

## Production data state

The current production database contains:

| Network resource | Rows |
| --- | ---: |
| Workspaces | 0 |
| Workspace members | 0 |
| Gateways | 0 |
| Telemetry records | 0 |

No production workspace or test gateway was created during release verification. The zero counts mean the feature is awaiting its first real workspace and authorized gateway enrollment; they do not indicate a failed migration.

## Shared TIKORA sign-in

Open the standalone portal from **Open standalone** inside the signed-in TIKORA Network feature. The parent and portal exchange a short-lived session message using strict origin/source checks. The portal verifies the token against the existing TIKORA Supabase Auth project. The access token is held in page memory and is not placed in a URL or local storage. Direct visits without the authenticated TIKORA opener remain unlinked.

The standalone portal's local-agent connector is separate from SSO. It connects only to `http://127.0.0.1:47831` on the computer running the browser, only after the user presses Connect. It requests GET endpoints, does not send the TIKORA token or Supabase key to the agent, and keeps returned host data in page memory. The full production-domain browser SSO round-trip has not yet been independently exercised in an authenticated browser session.

## Gateway agent setup

Requirements: Node.js 20 or newer, a computer you own or are authorized to administer, the public Supabase publishable/anon key, and the deployed gateway Edge Function URL.

Configure public project settings only:

```sh
export TIKORA_NETWORK_PUBLISHABLE_KEY='your-public-supabase-publishable-key'
export TIKORA_NETWORK_GATEWAY_URL='https://YOUR_PROJECT.supabase.co/functions/v1/tikora-network-gateway'
```

In the signed-in TIKORA Network workspace, create a pairing code and then run from the gateway-agent directory:

```sh
npm run pair
```

The pairing CLI creates a local Ed25519 identity and does not overwrite an existing gateway identity. On POSIX systems, the configuration directory is created with mode 0700 and the identity file with mode 0600. Keep the corresponding user-profile directory restricted on other operating systems.

Cloud sync is disabled by default. To send one signed heartbeat and telemetry snapshot:

```sh
export TIKORA_NETWORK_CLOUD_SYNC=true
npm run sync
```

Never put a Supabase service-role/secret key, TIKORA user access token, router password, SSH private key, VPN secret or vendor credential in browser code or the gateway agent's public configuration.

## Database and authorization

- The seven core workspace, membership, gateway, device, telemetry, configuration-job and audit tables have RLS enabled.
- Workspace read policies require authenticated users and an active membership; authentication alone does not grant workspace access.
- Browser clients have no direct insert/update path for server-managed gateway, device, telemetry, job or audit records.
- Pairing-session and request-nonce storage is server managed and is not directly readable by `anon` or `authenticated`.
- The public Network RPCs that must run with elevated database privileges use an empty `search_path`, require `auth.uid()`, and validate the caller's workspace role. Anonymous execution is denied.
- Gateway revocation changes status and records an audit event; it does not erase telemetry or audit history.

The Supabase security advisor reports broader project-level notices. In particular, it recognizes the Network's authenticated `SECURITY DEFINER` RPCs and server-only tables. These are documented, intentional design patterns with the explicit checks above; they should not be described as an overall project-wide zero-warning result.

## Modules and future hardware adapters

Product areas include WAN/ISP and modem inventory; routing, NAT, DHCP, DNS and IPAM; Ethernet and managed switching; Wi-Fi, guest access and mesh; connected-device inventory; firewall/VPN; traffic analytics; topology; gateway integration; audit history; and backups.

These product areas are not a claim that every vendor or hardware operation is available today. The current agent does not perform LAN scanning, discover arbitrary LAN clients, inspect packet contents, report router WAN throughput, alter network settings, run remote shell commands, or execute configuration jobs. Wi-Fi/hotspot control, DHCP/DNS/VLAN/routing/firewall changes, router adapters, configuration preview and rollback require supported equipment-specific adapters and real-device validation.

## Local preview

Open `index.html` in a modern browser. The initial dashboard has no required build step or third-party runtime dependency.

## Deployment

Standalone Render service:

- Service: `tikora-network` (static site)
- Repository: `ravaunrichards/Tikora_Network`
- Branch: `main`
- Automatic deployment: enabled
- GitHub Pages: optional manual fallback only

## Remaining real-world acceptance tests

- Complete an authenticated SSO session handoff between the production TIKORA and standalone domains.
- Enroll a real computer that the operator owns or is authorized to administer; verify pairing, signed heartbeat, signed telemetry and owner/admin revocation against the deployed production services.
- Confirm actual telemetry appears after enrollment.
- Implement and test specific router/modem/switch/access-point adapters only against supported hardware and documented APIs.
- Before enabling any network configuration writes, add capability allowlists, an impact preview, explicit operator confirmation, idempotency, audit history, deadlines and a recoverable rollback plan.

Until those real-world gates pass, Tikora Network is a deployed secure workspace/gateway/host-telemetry foundation—not a complete remote router-management product.

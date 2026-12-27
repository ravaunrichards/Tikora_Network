# Gateway pairing protocol — security gate

## Status

**Design only. Pairing is not implemented.** The local agent remains read-only and accepts no enrollment, pairing, configuration, or command requests. Do not expose a pairing endpoint until the authenticated TIKORA control-plane service exists and its authorization, persistence, and audit behavior have been tested.

## Trust boundaries

- The TIKORA browser is an untrusted client from the agent's perspective. Browser origin checks and CORS are defense-in-depth, not authentication.
- A TIKORA access token must never be sent directly to the local agent or stored by it.
- A pairing code is a bootstrap secret, not a durable device credential.
- The agent must not listen on a LAN interface or public address during bootstrap.
- Pairing must be scoped to one authenticated TIKORA user and one explicitly selected workspace/tenant.

## Required enrollment flow

1. The signed-in TIKORA client requests a pairing session from the authenticated TIKORA Network API. The API verifies the user's session, workspace membership, and permission to enroll a gateway.
2. The API creates a cryptographically random, single-use pairing identifier and short-lived secret. Store only a keyed hash of the secret. Enforce a short expiry (target: 2 minutes), one successful redemption, rate limits, and audit events.
3. The operator confirms the pairing on the local machine. The agent generates a persistent asymmetric device key pair locally; the private key never leaves the host.
4. The agent proves possession of its public-key counterpart through a challenge signed by the private key. The API verifies the signature and binds the public key to the one-time pairing session.
5. The API issues a device identity and a short-lived credential with narrowly scoped gateway permissions. Refresh credentials must rotate, be revocable, and be stored using the host OS credential store where available.
6. The TIKORA client displays the device name, operating system, detected capabilities, owner/workspace, and last-seen status. The user explicitly confirms the device before it is added to the workspace.
7. The agent periodically authenticates to the API over TLS, receives only authorized read scopes, and records a local audit trail for security-relevant events.

## Mandatory controls before implementation

- TLS certificate validation; no insecure TLS bypass.
- PKCE or an equivalent proof-of-possession design for browser-assisted enrollment.
- Server-generated cryptographic randomness; no timestamps, UUIDs, or human-entered names as secrets.
- Single-use redemption, expiry, rate limiting, and replay protection.
- Device key rotation, revocation, workspace isolation, and ownership transfer controls.
- CSRF protection for browser-initiated control-plane requests.
- Explicit capability grants; default deny for all operations.
- Audit events for enrollment, confirmation, credential rotation, revocation, and future privileged operations.
- No secrets in URLs, browser local storage, logs, analytics, crash reports, or support exports.
- A recovery and revocation path if the local machine is lost or compromised.

## Deferred until control plane is ready

- Agent pairing endpoints and enrollment UI.
- Persistent device credential issuance and refresh.
- Remote commands, network writes, router integrations, and LAN-wide discovery.
- Any firewall, DHCP, DNS, Wi-Fi, WAN, VLAN, hotspot, bridge, or routing changes.

## Acceptance criteria

Pairing may move from design to implementation only after the authenticated API, tenant model, device registry, audit storage, credential rotation, revocation, and end-to-end tests exist. A local-only pairing code without that control plane is not an acceptable substitute.

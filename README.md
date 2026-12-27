# Tikora Network

Premium, balanced wired + wireless network operations platform. Standalone web application with a planned first-party integration inside TIKORA.

## Product boundary

The web dashboard is a control plane and observability interface. Real network operations require a trusted local gateway agent and/or supported router, modem, switch, access point, OS networking API, or vendor API. A browser-only website cannot turn itself into a modem, router, hotspot, repeater, Ethernet switch, or radio transmitter.

The first milestone provides the premium dashboard, information architecture and a verified TIKORA session handoff for the standalone portal. Live telemetry, device discovery, configuration writes and gateway pairing are not yet connected.

## Modules

- WAN, modem and ISP connection inventory
- Router, routing, NAT, DHCP, DNS and IPAM
- Ethernet interfaces, managed switches, VLANs and PoE where supported
- Wi-Fi, hotspot, guest access, mesh, extender and repeater management
- Connected-device discovery and access policy
- Firewall, VPN and security controls
- Traffic analytics, speed, latency, jitter, packet-loss and diagnostics
- Safe network topology and configuration laboratory
- Gateway integrations, audit history and configuration backups

## Local preview

Open `index.html` in a modern browser. No build step or third-party runtime dependency is required for the initial dashboard.

## Deployment

Primary standalone deployment:
- Live site: https://tikora-network.onrender.com
- Render service: `tikora-network` (static site, free plan)
- Repository: `ravaunrichards/Tikora_Network`
- Branch: `main`
- Automatic deployment: enabled for commits to `main`

GitHub Pages remains an optional fallback workflow in `.github/workflows/pages.yml`; it is not required for the Render deployment.

## Shared TIKORA sign-in

Open the standalone portal using **Open standalone** from the signed-in TIKORA Network feature. The parent and portal exchange a short-lived session message using a strict origin/source check; the portal verifies the token with the existing TIKORA Supabase Auth project. The access token stays in memory only and is never placed in a URL or local storage. There is no separate Network Hub account or password. Direct visits without a TIKORA opener remain unlinked until opened from the authenticated TIKORA workspace.

## Security principles

- Never expose Supabase service-role keys, router passwords, SSH private keys, VPN secrets or vendor tokens in browser code.
- Use the existing TIKORA Supabase Auth project for integrated SSO; do not create a parallel identity store.
- Keep gateway credentials and privileged operations server-side or in the local agent.
- Require explicit authorization, least privilege, input validation, audit records and confirmation for disruptive network changes.
- Pair local agents with short-lived one-time codes and rotate credentials.
- Do not silently change firewall, WAN, DHCP, DNS, Wi-Fi or VLAN settings.

## Planned delivery phases

1. Repository and dashboard foundation.
2. Shared TIKORA identity and secure API contract.
3. Gateway agent and device discovery — read-only local interface discovery is now scaffolded in `gateway-agent/`; CI validation is running.
4. Read-only telemetry and diagnostics.
5. Controlled configuration operations.
6. Wireless and Ethernet integrations.
7. Security, VPN and automation.
8. Network laboratory.
9. Standalone production hardening.
10. TIKORA full-page integration and end-to-end validation.

A phase is complete only after implementation and tests, not because a UI placeholder exists.

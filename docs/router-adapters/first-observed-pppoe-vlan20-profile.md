# First observed router compatibility profile

**Profile status:** operator-reported observations; not a live device integration  
**Capture date:** 2026-12-28  
**Purpose:** guide a future, strictly read-only adapter for a PPPoE/VLAN broadband router.

## Identification confidence

- Firmware string observed: `V2.00.11.014`.
- Exact router manufacturer, retail model, hardware revision and supported management API are **not confirmed**.
- The router LAN MAC prefix shown in the operator's console maps to an IEEE-registered OUI held by SERNET (Suzhou) Technologies Corporation. This is only an OUI registrant clue; it does not prove the finished router brand or model. Reference: https://maclookup.app/macaddress/7c131d
- Do not use the serial number, full MAC addresses, PPPoE account name, WAN address, DNS addresses, SSIDs, client identifiers or any password as a public fixture or source-code constant.

## Observed WAN characteristics

- Connection type: PPPoE with ISP VLAN tag 20.
- MTU shown: 1500.
- IPv6 WAN mode shown: none.
- DNS acquisition option: automatic.
- IPv4 firewall: enabled.
- WAN address observed by the operator was in IETF shared address space `100.64.0.0/10`. Treat this as **CGNAT likely**, not as a confirmed public IPv4 address. Reference: RFC 6598, https://www.rfc-editor.org/rfc/rfc6598
- A reported 2500 Mbps port-speed value is a link/port indication; it is not evidence of a 2.5 Gbps internet subscription or measured WAN throughput.

## Observed LAN characteristics

- LAN gateway is in the private `192.168.0.0/16` range; do not infer a subnet mask or DHCP pool from the gateway address alone.
- DHCPv4: enabled.
- DHCPv6: enabled.
- Router advertisements: enabled.
- The exact DHCP pool, lease duration, reserved clients, IPv6 mode/prefix and LAN subnet mask were not present in the supplied transcription.

## Observed wireless characteristics

- Main radio bands: 2.4 GHz and 5 GHz; both shown enabled.
- Guest radio bands: 2.4 GHz and 5 GHz; both shown enabled.
- Main 2.4 GHz channel/bandwidth: channel 2 / 20 MHz.
- Main 5 GHz channel/bandwidth: channel 149 / 80 MHz.
- Main security was displayed as mixed WPA/WPA2 PSK with TKIP/AES.
- Guest security was displayed as WPA/WPA2.
- WPS controls were present, but the supplied text does not establish whether WPS is enabled.
- Do not store any SSID or pre-shared key from the router console in this repository.

## Remote administration and safety boundary

- The router UI contains a remote-management option; its current enabled state was not established by the supplied text.
- The operator explicitly requires the main router and modem to remain unchanged. Therefore this profile authorizes **inspection only**. Never enable remote management, submit a form, press Apply, reboot, reset, change firmware, or modify WAN/LAN/Wi-Fi/firewall settings.
- Do not attempt to recover, guess or request the PPPoE or router administrator password in chat.
- Prefer outbound, authenticated, signed gateway telemetry for remote monitoring. Do not depend on inbound port forwarding or publicly expose the router admin interface, especially while CGNAT is likely.

## Adapter design requirements

The first implementation for this hardware family must be a read-only adapter and must not be advertised as supported until the exact model and interface are verified.

Required adapter stages:

1. Identify the exact product/model and firmware from a trusted device-information page or vendor API.
2. Detect the documented read-only management method (for example, authenticated local HTTPS API, SNMPv3 read-only, or another vendor-documented interface). Do not assume TR-069/USP, SNMP, SSH or a web API is available merely because the UI exists.
3. Read and timestamp WAN link/session state, WAN address classification, DNS, LAN interface state, DHCP pool/leases, radio state/channel/bandwidth/security mode, guest-network state and connected-client summaries only where the hardware exposes them.
4. Mark every field with provenance: `device_live`, `operator_reported`, `gateway_observed` or `unknown`. Never display operator-copied values as live measurements.
5. Keep credentials in a protected local secret store or device-specific secure credential broker. Never put PPPoE secrets, router passwords, Wi-Fi PSKs, service-role keys or private signing keys in browser code, public repository files, telemetry payloads or logs.
6. No write endpoints or configuration jobs for this profile. Any future write-capable adapter must be a separate, explicitly approved project with capability allowlists, impact preview, operator confirmation, audit trail, timeouts and a tested rollback path.

## Current TIKORA Network capability boundary

The current Windows gateway agent is loopback-only and read-only. It exposes host health, operating-system interface inventory and host telemetry. It does not currently authenticate to this router, query its WAN/Wi-Fi/DHCP pages, scan LAN clients, or modify router settings. A manually copied status page is evidence for adapter planning, not a live integration.

## Missing evidence before model-specific support

- Exact manufacturer and retail model.
- Hardware revision and full firmware/build identifier (if provided separately).
- A vendor-published API, SNMP MIB, or other documented read-only interface for this exact model/firmware.
- Read-only administrator access or an authorized, device-local credential flow.
- Verified mapping of each returned value to the fields shown in the router UI.

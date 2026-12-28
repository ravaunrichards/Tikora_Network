# Flow Jamaica — ISP and home-network compatibility research

**Research captured:** 2026-12-28  
**Scope:** public Flow Jamaica material and the operator-supplied router status pages.  
**Safety boundary:** this research is for inventory and read-only adapter planning. It does not authorize changes to the operator's Flow modem, ONT, router or Wi-Fi network.

## Findings that are directly supported by Flow's public material

### Broadband and customer equipment

- Flow Jamaica currently advertises fibre home internet. Availability and offered speeds depend on the service address.
- The public plan page lists Internet Vital at up to 400 Mbps download / 100 Mbps upload and Internet Extra at up to 600 Mbps download / 100 Mbps upload, effective October 1, 2026. These are plan examples, not evidence of this customer's subscription or measured speed.
- Flow's own router explainer distinguishes a modem (the device bringing the service into the premises) from a router (the device distributing it to local clients), while noting that both functions may be combined in one residential gateway.
- Flow's published standard terms effective January 1, 2026 state that, where a customer supplies a router, Flow may assist with configuration following a customer request confirmed in writing; Flow may refuse assistance if the router is not recommended or certified as compatible.

Sources:
- https://discoverflow.co/jamaica/broadband/overview
- https://discoverflow.co/jamaica/support-guide/router
- https://discoverflow.co/jamaica/terms-and-conditions-new (clauses 6.6 and 9.8 onward)

### Flow Smart Wi-Fi

Flow's Jamaica Smart Wi-Fi product page describes:
- View connected devices and manage screen time / user access.
- Set up Wi-Fi extenders with guided onboarding.
- Share guest access through QR codes.
- View per-device data performance and usage.
- Parental-control features and guest-password creation.
- Mesh/extender path behaviour when an extender loses power or another path is better.

Flow says the modem/ONT/gateway must support the service and instructs customers to call its contact centre to check compatibility. The page lists 1-800-804-2994 for that compatibility check.

Important app-availability caution: Flow's product page still describes the Flow Smart Wi-Fi app as available for Android and Apple devices. However, third-party app-store trackers report the Android listing was unpublished from Google Play in July 2025. Do not make TIKORA depend on that app being installable today; ask Flow whether the Smart Wi-Fi service/app is still provisioned and supported for this specific account and gateway.

Sources:
- https://discoverflow.co/jamaica/smart-wifi-service
- https://www.appbrain.com/app/flow-smart-wi-fi/com.assiainc.cloudcheck.flow
- https://chrome-stats.com/d/com.assiainc.cloudcheck.flow

## Evidence from the operator-supplied router page (not independently queried)

The customer pasted a router status summary showing:
- WAN connection type displayed as PPPoE + VLAN 20.
- MTU displayed as 1500.
- IPv6 WAN mode displayed as None.
- Automatic DNS acquisition selected.
- IPv4 firewall displayed as On.
- LAN DHCP, DHCPv6 and router advertisements displayed as On.
- Separate 2.4 GHz and 5 GHz main and guest wireless networks.
- Main 2.4 GHz channel 2 / 20 MHz and main 5 GHz channel 149 / 80 MHz.
- Firmware string V2.00.11.014.
- The WAN IPv4 value supplied by the customer was in `100.64.0.0/10`, which is IETF shared address space for carrier-grade NAT (CGNAT). This is strong evidence that this WAN session is behind an upstream shared-address network, but Flow must confirm the service's exact IP allocation and whether a public/static IPv4 option is available.

Sources:
- https://www.rfc-editor.org/rfc/rfc6598
- Customer-supplied system-information, WAN Setup, LAN Setup and Basic Setup screen transcription (2026-12-28).

The PPPoE + VLAN 20 values are recorded as observed configuration for this customer's specific router. An unrelated public discussion by another Flow customer also mentions PPPoE and VLAN 20, but this is anecdotal and not an official Flow provisioning specification:
- https://www.reddit.com/r/Ubiquiti/comments/1n5rps7/

## Hardware identification clue — not a confirmed model

The LAN MAC prefix in the operator's pasted status page is registered to SERNET (Suzhou) Technologies Corporation. A Suzhou Industrial Park government profile describes Sernet Suzhou as a subsidiary of SerComm and a supplier of broadband gateway equipment, including GPON gateway products.

This makes a SerComm/SERNET-related hardware origin a plausible lead for identification, but the OUI is not a model number and does not prove the actual retail brand, exact OEM, Flow provisioning platform or supported API. The hardware model and hardware revision remain unknown. The serial number is deliberately not retained here.

Sources:
- https://maclookup.app/macaddress/7c131d
- https://www.sipac.gov.cn/english/dthg/2014y/201407/t20140718_284270.htm

## TIKORA Network adapter strategy for Flow

### Preferred connection order

1. **Documented local read-only CPE interface:** after the exact model/firmware is identified, check for a vendor-supported read-only API, SNMPv3 read-only profile or other documented management interface. Do not assume the router UI implies an API exists.
2. **Flow Smart Wi-Fi / ISP-managed integration:** ask Flow whether there is a supported customer or partner API, OAuth integration, webhook or approved export for connected-device inventory, usage, guest network and extender topology. Public material confirms app features but does not document a developer API.
3. **Outbound TIKORA gateway:** continue using the existing signed gateway channel to send observations outbound. This is particularly important while CGNAT is likely; do not expose the router's admin interface or open inbound ports as a workaround.
4. **Manual/operator-reported inventory:** until a live adapter exists, allow router facts to be recorded with explicit `operator_reported` provenance and capture time. Never represent them as live status.

### Read-only fields to target

- CPE identity: vendor, model, hardware revision, firmware/build.
- WAN: link state, PPPoE session state, VLAN ID, MTU, WAN address classification (public/private/shared), gateway, DNS, uptime and reconnect counters.
- LAN: LAN subnet and mask, DHCP pool, lease records, reservations and IPv6 mode/prefix.
- Wi-Fi: radio state, bands, channel, channel width, security mode, SSID visibility (SSID itself should be treated as private), client association and RSSI.
- Guest Wi-Fi: radio state, guest isolation and connected-client count, where exposed.
- Ethernet: port state, negotiated speed, duplex, error counters and connected-device identity, where exposed.
- Flow Smart Wi-Fi: managed extender inventory, per-device usage and access schedules, but only through a Flow-authorized supported interface.

Every data field must carry provenance such as `device_live`, `isp_api`, `gateway_observed`, `operator_reported` or `unknown`, plus `observed_at`, adapter version and confidence.

## Explicit non-goals and safety restrictions

- Do not store the PPPoE username/password, router admin password, Wi-Fi pre-shared keys, exact customer WAN IP, full MAC addresses or device serial number in repository files, source fixtures, logs or public telemetry.
- Do not try default-password lists, brute force, password extraction or firmware-specific exploit paths.
- Do not enable remote management, TR-069/USP write paths, SSH, port forwarding or vendor cloud access merely to make TIKORA connect.
- Do not submit LAN/WAN/Wi-Fi/firewall forms, press Apply, reboot, factory-reset, update firmware, change bridge mode, DHCP, DNS, VLAN, PPPoE, passwords or radio settings.
- The operator explicitly requires the main router and modem to remain untouched. This Flow profile is read-only.
- The currently deployed TIKORA Network Windows gateway agent is read-only and reports host telemetry. It does not currently query this Flow router or enumerate the complete LAN.

## Questions Flow support should answer before adapter work

1. What exact manufacturer, model and hardware revision are the customer's modem/ONT and router?
2. Is the supplied router a SerComm/SERNET model, and what is the exact product code?
3. Is the customer's connection FTTH/GPON, HFC/DOCSIS, Ethernet handoff from a separate ONT/modem, or another access type?
4. Are PPPoE and VLAN ID 20 the expected provisioned values for this exact service and gateway? Which authentication method is used? (Do not provide the credentials to TIKORA.)
5. Is the observed WAN address in CGNAT space by design? Can Flow provide a public IPv4 or static IPv4 option, and under what plan/terms?
6. Does this exact modem/ONT/router support Flow Smart Wi-Fi? Is the app and service currently provisioned and supported for this account?
7. Does Flow provide an approved, documented read-only API, SNMP MIB/profile or partner integration for device inventory, Wi-Fi state, usage and extender topology?
8. Is there an approved support process for recovering access to the router administrator account without factory-resetting or changing the configuration?

Flow contact references published on its Jamaica site:
- Contact centre: 1-800-804-2994
- WhatsApp: https://api.whatsapp.com/send?phone=18766202200

## Current conclusion

Flow is confirmed as the ISP by the operator. The supplied router screens provide useful per-installation evidence (PPPoE + VLAN 20 and dual-band Wi-Fi), and Flow's public Smart Wi-Fi service suggests a potential source for client/extender telemetry. The exact customer hardware, access technology, public-IP options and programmatic integration method remain unconfirmed. TIKORA should implement no Flow-specific live adapter until Flow or the exact device's official documentation supplies a supported read-only contract.

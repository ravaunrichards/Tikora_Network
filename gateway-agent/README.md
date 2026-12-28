# Tikora Network Gateway Agent

The local Gateway Agent HTTP interface is intentionally **read-only**. A separate opt-in cloud client supports one-time Ed25519 gateway enrollment, signed heartbeat and host-telemetry uploads. Cloud pairing does not add router-control or network-configuration privileges.

## Requirements

- Node.js 20 or newer
- Run only on a computer or server you own or are authorized to administer

## Run

```sh
cd gateway-agent
npm test
npm start
```

Default listener: `http://127.0.0.1:47831`

Optional port override: `TIKORA_NETWORK_AGENT_PORT=47832 npm start`

## Endpoints

- `GET /health`
- `GET /api/v1/capabilities`
- `GET /api/v1/interfaces`
- `GET /api/v1/telemetry`

The interface response contains operating-system interface names, IP addresses, netmasks, CIDR values, MAC addresses when available, and a basic address-scope classification. The telemetry endpoint reports host uptime, load averages, memory totals and (on Linux) cumulative per-interface byte, packet, error and drop counters from `/proc/net/dev`. After two valid samples, it estimates receive/transmit bytes per second from counter deltas; the first sample and counter resets return a null rate.

## Security boundary

- Binds to IPv4 loopback only; it is not exposed to the LAN or public internet.
- Rejects unapproved browser origins and non-loopback Host headers.
- Only accepts GET and OPTIONS; all write methods return `405 read_only_agent`.
- Sends no router credentials, Supabase secrets or TIKORA access tokens.
- Does not scan other devices, capture packets, change routes, enable hotspots, modify firewall rules, or write network configuration.

This local interface is a host-discovery foundation, not a router control plane. The cloud pairing and host-telemetry paths are implemented separately; LAN-device discovery and router configuration remain unavailable. Any future write operation must include a validated preview, explicit user confirmation, idempotency protection, audit logging and a rollback strategy.

## Connect the local read-only agent to the portal

Run the agent on the **same computer that is running the browser**:

```sh
cd gateway-agent
npm test
npm start
```

Open Tikora Network, choose **Gateway & integrations**, then choose **Connect this computer**. Your browser connects only to `http://127.0.0.1:47831` and requests the read-only health, capability, interface and telemetry endpoints. Modern browsers can ask for Loopback network permission on the first connection; allow it for the Tikora Network site. If it was previously blocked, re-enable Loopback network access in that site's browser permissions and reconnect. The portal does not send your TIKORA access token or Supabase key to the agent and keeps the returned details in page memory only.

This connection inventories the host computer's interfaces. It does **not** discover every device on the LAN, measure the router's WAN throughput, pair a modem/router, or change Wi-Fi, hotspot, firewall, routing or Ethernet settings. Cloud pairing below registers this computer as a read-only gateway; it does not turn the computer into a router-management appliance.

## Secure cloud pairing (read-only gateway)

This optional gateway identity flow is separate from the loopback browser connector. It pairs the agent to a TIKORA Network workspace using a one-time 256-bit code and an Ed25519 key pair. The gateway service stores the public key and fingerprint; the private key remains on this computer in an owner-only file under `~/.config/tikora-network/gateway-identity.json` (mode 0600, parent directory mode 0700). Do not copy that identity file to another device or share it.

### Before pairing

1. In the signed-in TIKORA Network workspace, request a one-time gateway pairing code.
2. On the computer that will run the gateway agent, configure the **public** Supabase publishable/anon key and the deployed gateway Edge Function URL:

```sh
export TIKORA_NETWORK_PUBLISHABLE_KEY='your-public-supabase-publishable-key'
export TIKORA_NETWORK_GATEWAY_URL='https://YOUR_PROJECT.supabase.co/functions/v1/tikora-network-gateway'
```

3. Run the pairing command and paste the one-time code when prompted:

```sh
npm run pair
```

The CLI sends the one-time code and public key to the server, signs the server challenge with the private Ed25519 key, and stores the identity only after the server confirms the gateway is active. The code is single-use and expires after five minutes. The CLI never accepts a Supabase service-role or secret key.

### Continuous signed host telemetry

Cloud sync is off by default. To run the local agent with signed heartbeats and host snapshots every minute:

**PowerShell (Windows):**
```powershell
$env:TIKORA_NETWORK_CLOUD_SYNC = 'true'
$env:TIKORA_NETWORK_SYNC_INTERVAL_MS = '60000'
npm.cmd start
```

**Bash (Linux/macOS):**
```sh
TIKORA_NETWORK_CLOUD_SYNC=true TIKORA_NETWORK_SYNC_INTERVAL_MS=60000 npm start
```

The agent sends one heartbeat and telemetry snapshot immediately after it starts, then repeats at the configured interval. The interval is clamped to 30 seconds through 15 minutes. Sync requests are signed with the paired Ed25519 identity, a timestamp and a fresh UUID nonce. The server rejects expired timestamps, invalid signatures, revoked gateways and replayed nonces. Only local host telemetry is sent; the agent still has no LAN scan, packet capture, modem/router access or configuration-write capability.

To send only one snapshot without starting the loop, set `TIKORA_NETWORK_CLOUD_SYNC=true` and run `npm run sync`.

### Current hardware boundary

The paired gateway foundation records the gateway identity, heartbeat and host telemetry. The database also has a server-managed device registry, but this agent does not populate LAN-device inventory. Telemetry currently covers host uptime, load and memory; Linux can additionally report cumulative local-interface counters from `/proc/net/dev`. Windows and macOS do not provide those per-interface byte counters through this release. The agent does not discover all clients behind a router or expose WAN, Wi-Fi, hotspot, Ethernet, VLAN, firewall, DHCP, DNS or routing mutations. Real router adapters and configuration-job preview/approval/rollback remain separate release gates.

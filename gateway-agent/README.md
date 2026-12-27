# Tikora Network Gateway Agent

The first agent milestone is intentionally **read-only**. It inventories network interfaces on the machine where it runs and exposes a small loopback-only HTTP API for local development.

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

This is a discovery foundation, not a router control plane. Device discovery, telemetry, pairing and configuration adapters remain separate gated phases. Any future write operation must include a validated preview, explicit user confirmation, idempotency protection, audit logging and a rollback strategy.

## Connect the local read-only agent to the portal

Run the agent on the **same computer that is running the browser**:

```sh
cd gateway-agent
npm test
npm start
```

Open Tikora Network, choose **Gateway & integrations**, then choose **Connect this computer**. Your browser connects only to `http://127.0.0.1:47831` and requests the read-only health, capability, interface and telemetry endpoints. Modern browsers can ask for Loopback network permission on the first connection; allow it for the Tikora Network site. If it was previously blocked, re-enable Loopback network access in that site's browser permissions and reconnect. The portal does not send your TIKORA access token or Supabase key to the agent and keeps the returned details in page memory only.

This connection inventories the host computer's interfaces. It does **not** discover every device on the LAN, measure the router's WAN throughput, pair a modem/router, or change Wi-Fi, hotspot, firewall, routing or Ethernet settings. Remote hardware management remains unavailable until a separately secured gateway control plane and supported hardware adapters are implemented and tested.

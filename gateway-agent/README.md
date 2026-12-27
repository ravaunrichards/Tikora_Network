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

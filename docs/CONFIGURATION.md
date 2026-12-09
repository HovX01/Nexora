# Nexora — Theme Configuration & Original Komari Compatibility

## 1. Display-Only Architecture

Nexora is strictly a **display-only frontend theme** built to run directly on top of an unmodified Komari Server Monitoring backend. It reads only from original Komari API endpoints:

- `GET /api/public` — Site metadata and `komari-theme.json` managed display defaults
- `GET /api/me` — Active Komari session indicator
- `GET /api/nodes` — Monitored VPS hardware, group, `tags`, `price`, `billing_cycle`, `currency`, `expired_at`, and `auto_renewal`
- `GET /api/live` / `GET /api/recent/:uuid` — Real-time CPU, memory, swap, disk, load, and network metrics
- `GET /api/records/load` — Historical telemetry time series
- `GET /api/records/ping` — Historical ping probe latency

No custom backend routes or database changes are needed.

## 2. Komari Theme Manager Settings (`komari-theme.json`)

| Key | Type | Default | Description |
| --- | --- | --- | --- |
| `defaultTheme` | `select` (`light`, `dark`) | `light` | Initial color mode for new visitors. |
| `defaultServerView` | `select` (`cards`, `table`) | `cards` | Default server directory view on desktop. |
| `refreshIntervalSeconds` | `number` (`2`–`30`) | `3` | Live polling / WebSocket refresh interval in seconds. |
| `brandTagline` | `string` | `Infrastructure at a Glance.` | Subtitle configured for the Nexora theme. |

## 3. Per-VPS Pricing, Bandwidth & Tag Formatting

- **Node Tags**: Nexora parses both Komari's semicolon-separated string format (e.g. `"eu-central;api-gateway;nvme"`) and array tags, automatically stripping internal Komari tag directives such as `<TRD:1>`.
- **Per-Node Pricing**: Supports monthly (`30` days), quarterly (`90` days), semi-annual (`180` days), yearly (`365` days), multi-year (`730`–`1825` days), custom day cycles, and free/one-time (`0` or `-1`) nodes, normalizing paid recurring nodes into an admin-only unified `$` USD Expense Summary with native currency totals underneath.
- **Per-Node Bandwidth Quotas**: Automatically displays live upload/download speeds plus cumulative traffic usage and quota progress following Komari's `traffic_limit` and `traffic_limit_type` (`sum`, `max`, `min`, `up`, `down`) rules.

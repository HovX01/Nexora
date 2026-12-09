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
| `defaultTheme` | `select` (`dark`, `light`) | `dark` | Initial color mode for new visitors. |
| `defaultServerView` | `select` (`table`, `cards`) | `table` | Default server directory view on desktop. |
| `showNodePrice` | `switch` | `true` | Show each VPS's Komari price, billing cycle, and expiration countdown. |
| `showNodeTags` | `switch` | `true` | Show each VPS's Komari tags and enable tag filtering. |
| `showExpenseSummary` | `switch` | `true` | Show aggregate Monthly and Yearly VPS Expense Summary cards derived from Komari node pricing. |
| `refreshIntervalSeconds` | `number` (`2`–`30`) | `3` | Live polling refresh interval in seconds. |
| `brandTagline` | `string` | `Infrastructure at a Glance.` | Subtitle shown under the Nexora logo. |

## 3. Per-VPS Pricing & Tag Formatting

- **Node Tags**: Nexora parses both Komari's semicolon-separated string format (e.g. `"eu-central;api-gateway;nvme"`) and array tags, automatically stripping internal Komari tag directives such as `<TRD:1>`.
- **Per-Node Pricing**: Supports monthly (`30` days), quarterly (`90` days), semi-annual (`180` days), yearly (`365` days), custom day cycles, and free/one-time (`0` or `-1`) nodes, normalizing paid recurring nodes into the Overview Monthly & Yearly VPS Expense Summary cards.

# Nexora — Theme for Komari Server Monitoring

**Infrastructure at a Glance.**

Nexora is a modern, responsive, **display-only** frontend theme for [Komari Server Monitoring](https://github.com/komari-monitor/komari) (`v1.0.5+`). It works out of the box with stock Komari endpoints (`/api/public`, `/api/me`, `/api/nodes`, `/api/clients` WebSocket, `/api/records/load`, `/api/records/ping`)—requiring **zero backend modifications**.

![Nexora Dark Overview](./docs/screenshots/overview-dark.png)

---

## Screenshots

### Dark Mode — Overview & Admin Expense Summary
Displays real-time fleet KPIs, global CPU/Memory & Network throughput charts, and an **Admin-only VPS Expense Summary** that computes a unified `$` USD monthly & yearly total with the exact native per-currency breakdown (e.g., `USD + EUR`) directly underneath.

![Nexora Overview Dark](./docs/screenshots/overview-dark.png)

### Light Mode
Full dual-theme support with high-contrast typography and automatic preference persistence.

![Nexora Overview Light](./docs/screenshots/overview-light.png)

### Monitored Servers — Table View
Compact high-density server list with animated radial CPU gauges, CPU model names, 10-cell segmented Memory meters, notched Disk meters, live TX/RX Network ratio bars, always-visible per-VPS pricing & renewal status, clickable `#tags`, and fixed default ordering (`Sort: Fixed`) so rows never jump during live refreshes.

![Nexora Server Table View](./docs/screenshots/servers-table.png)

### Monitored Servers — Card Grid View
Switch seamlessly between compact Table view and responsive Card Grid view with live search (by server name, CPU model, region, group, or tag) and instant status/group/tag filters.

![Nexora Server Cards View](./docs/screenshots/servers-cards.png)

### Node Telemetry Details
Click any server to inspect real-time CPU, Memory, Disk, and Swap utilization, hardware & billing metadata, network interfaces, historical load charts, and ping latency monitors across `1h`, `6h`, `24h`, `7d`, and `30d` windows.

![Nexora Server Detail View](./docs/screenshots/server-detail.png)

---

## Key Features

- **100% Display-Only & Stock Komari Compatible**: Connects natively to Komari's public/admin REST endpoints and live WebSocket (`/api/clients`), preserving all native Komari node fields.
- **Admin-Only Multi-Currency Expense Summary**: Automatically hidden from guest visitors (`me.logged_in === false`). For signed-in Komari admins, normalizes monthly (`30d`), quarterly (`90d`), semi-annual (`180d`), yearly (`365d`), and multi-year (`2yr`–`5yr`) plans into a unified `$` USD total with native currency totals displayed underneath.
- **Global Fleet Telemetry Charts**: Aggregates real per-node `/api/records/load` history across active nodes into unified **Fleet CPU & Memory Utilization** and **Fleet Network Throughput** charts, with live rolling telemetry fallback.
- **Upgraded Resource Meters**: Radial SVG CPU rings with short processor model labels, segmented Memory cells, notched precision Disk meters, and proportional Upload/Download network bars.
- **Stable Ordering & Zero Layout Shift**: Defaults to Komari's native node order (`Sort: Fixed`) so servers stay in place during live updates, with dropdown menus locked cleanly against scrollbar shift.
- **Dual Dark / Light Theme**: Crisp dark slate and light palettes with tabular monospace numerals (`tabular-nums`) for clean vertical scanning.

---

## Installing in Komari

### Option 1: Install via GitHub Releases (Recommended)

This repository includes an automated GitHub Actions workflow (`.github/workflows/release.yml`) that stamps `komari-theme.json` with the release version and repository URL, builds `dist/`, and publishes `nexora-komari-theme.zip`.

1. Push this repository to GitHub.
2. Open the **Actions** tab → **Build & Release Komari Theme** → click **Run workflow** and enter a version tag (for example, `v1.0.2`), **or** push a git tag:
   ```bash
   git tag v1.0.2
   git push origin v1.0.2
   ```
3. Wait for the workflow to finish and create the GitHub Release containing `nexora-komari-theme.zip`.
4. In your Komari Admin Panel (`/admin`), go to **Settings → Theme Management**:
   - Paste your GitHub repository URL (`https://github.com/<your-user>/<your-repo>`) to install or pull updates automatically, **or**
   - Download `nexora-komari-theme.zip` from the Releases page and upload it directly.
5. Activate **Nexora** as your active theme.

> **Tip:** To update Komari to a newer version later, simply run the **Build & Release Komari Theme** workflow with a bumped tag (e.g., `v1.0.3`), then click **Update** inside Komari's Theme Management panel.

### Option 2: Build Manually from Source

Requires Node.js 20+.

```bash
npm install
npm run build
zip -r nexora-komari-theme.zip komari-theme.json preview.png dist/
```

Upload `nexora-komari-theme.zip` in Komari under **Admin → Settings → Theme Management** and activate **Nexora**.

---

## Theme Configuration

Inside Komari **Settings → Theme Management → Nexora**, you can configure:

| Setting | Options / Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `defaultTheme` | `dark`, `light` | `dark` | Initial color mode for first-time visitors |
| `defaultServerView` | `table`, `cards` | `table` | Default server directory layout |
| `refreshIntervalSeconds` | `2` – `30` (number) | `3` | Live telemetry polling / WebSocket request interval |
| `brandTagline` | string | `Infrastructure at a Glance.` | Subtitle shown beneath the Nexora brand mark |

Per-VPS pricing (`price`, `currency`, `billing_cycle`, `expired_at`, `auto_renewal`) and `tags` are read directly from each node's standard settings in Komari. See [docs/CONFIGURATION.md](./docs/CONFIGURATION.md) and [docs/INSTALLATION.md](./docs/INSTALLATION.md) for additional details.

---

## Local Development Preview

To run Nexora locally with built-in preview telemetry (no live Komari server required):

```bash
npm install
npm run dev
```

Open `http://localhost:3000` in your browser.

To run the unit test suite:

```bash
npx tsx --test src/utils/telemetry.test.ts
```

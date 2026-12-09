# Nexora — Theme for Komari Server Monitoring

**Infrastructure at a Glance.**

Nexora is an ultra-clean, Swiss-minimalist, **display-only** frontend theme for [Komari Server Monitoring](https://github.com/komari-monitor/komari) (`v1.0.5+`). It works out of the box with stock Komari endpoints (`/api/public`, `/api/me`, `/api/nodes`, `/api/clients` WebSocket, `/api/records/load`, `/api/records/ping`)—requiring **zero backend modifications**.

![Nexora Light Overview](./docs/screenshots/overview-light.png)

---

## Screenshots

### Light Mode — Fleet Pulse, Regional Globe & 4-Column VPS Cards
Warm alabaster canvas paired with flat white cards, hairline borders, a single-line fleet pulse strip, a collapsible dotted world globe with clickable country filters, and 2×2 quarter-tick metric meters (CPU + processor model, RAM, Disk, and cumulative Traffic/Bandwidth quota) alongside live upload/download sparklines.

![Nexora Overview Light](./docs/screenshots/overview-light.png)

### Dark Mode — Matte Obsidian
Full dual-theme support with a matching matte obsidian dark palette and crisp tabular monospace numerals.

![Nexora Overview Dark](./docs/screenshots/overview-dark.png)

### Real-Time Fleet Telemetry & VPS Bandwidth Quotas
Live-updating **Fleet CPU & Memory Utilization** and **Fleet Network Throughput** charts (`Live`, `1h`, `6h`, `24h`, `7d`, `30d`) alongside per-VPS bandwidth usage, quota progress, and admin-only unified `$` USD expense totals (hidden from guest visitors).

![Nexora Fleet Telemetry & Cards](./docs/screenshots/servers-cards.png)

### Monitored Servers — Table View
Switch in one click between the 4-column Card Grid and high-density Table View with fixed default ordering (`Default order`) so servers never jump during live refreshes.

![Nexora Server Table View](./docs/screenshots/servers-table.png)

### Node Telemetry Details
Click any server to inspect real-time CPU, Memory, Disk, and Swap utilization, hardware and billing metadata, network interfaces, monthly bandwidth quota, historical load charts, and ping latency monitors across `Live`, `1h`, `6h`, `24h`, `7d`, and `30d` windows.

![Nexora Server Detail View](./docs/screenshots/server-detail.png)

---

## Key Features

- **100% Display-Only & Stock Komari Compatible**: Connects natively to Komari's public/admin REST endpoints and live WebSocket (`/api/clients`), preserving all native Komari node fields.
- **Fleet Pulse Strip & Dotted World Globe**: Instant online count, live aggregate upload/download speeds, inline CPU/RAM/Disk/vCPU summary, micro-sparkline, and a collapsible regional overview with clickable country filters.
- **Minimalist 4-Column VPS Cards & Table View**: Displays country code badges, OS/architecture/virtualization, uptime, 2×2 quarter-tick bars (CPU + short processor model, RAM, Disk, and Traffic/Bandwidth quota honoring Komari's `traffic_limit_type`), live `↑/↓` speeds + micro-sparklines, and quiet pricing/renewal footers.
- **Real-Time Fleet Telemetry Charts**: Aggregates per-node `/api/records/load` history across active nodes into unified **Fleet CPU & Memory Utilization** and **Fleet Network Throughput** charts that update continuously with live WebSocket ticks.
- **Admin-Only Multi-Currency Expense Summary**: Automatically hidden from guest visitors (`me.logged_in === false`). For signed-in Komari admins, normalizes monthly (`30d`), quarterly (`90d`), semi-annual (`180d`), yearly (`365d`), and multi-year (`2yr`–`5yr`) plans into a unified `$` USD total with native currency totals displayed underneath.
- **Stable Ordering & Keyboard Navigation**: Defaults to Komari's native node order (`Default order`) so rows and cards stay in place during live updates, with `/` quick-search focus and zero layout shift.
- **Dual Alabaster Light / Obsidian Dark Theme**: Clean high-contrast typography with tabular monospace numerals (`tabular-nums`).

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
| `defaultTheme` | `light`, `dark` | `light` | Initial color mode for first-time visitors |
| `defaultServerView` | `cards`, `table` | `cards` | Default server directory layout |
| `refreshIntervalSeconds` | `2` – `30` (number) | `3` | Live telemetry polling / WebSocket request interval |
| `brandTagline` | string | `Infrastructure at a Glance.` | Subtitle configured for the Nexora theme |

Per-VPS pricing (`price`, `currency`, `billing_cycle`, `expired_at`, `auto_renewal`), bandwidth limits (`traffic_limit`, `traffic_limit_type`), and `tags` are read directly from each node's standard settings in Komari. See [docs/CONFIGURATION.md](./docs/CONFIGURATION.md) and [docs/INSTALLATION.md](./docs/INSTALLATION.md) for additional details.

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

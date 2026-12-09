# Nexora — Komari Theme Installation Guide

Nexora is a **display-only frontend theme** for **Komari Server Monitoring** (`komari-monitor/komari` v1.0.5+). It requires **zero modifications** to your original Komari backend.

## 1. Prerequisites

- Komari Server Monitoring v1.0.5 or newer (with Theme Manager support).
- Node.js 20+ (only required when building the theme from source).

## 2. Building the Theme Package

```bash
npm install
npm run build
```

This compiles the optimized static React + TypeScript bundle into `dist/`.

Bundle `komari-theme.json` alongside `dist/` into an archive for Komari's Theme Manager:

```bash
zip -r nexora-theme.zip komari-theme.json dist/
```

## 3. Installing via Komari Theme Manager

1. Sign in to your original Komari Admin Panel (`/admin`).
2. Navigate to **Settings → Theme Management**.
3. Upload `nexora-theme.zip` and activate **Nexora**.
4. Configure per-VPS pricing (`price`, `billing_cycle`, `currency`, `expired_at`, `auto_renewal`) and `tags` directly on each node inside your original Komari Admin Panel—Nexora displays them automatically.

## 4. Local Preview Mode

For local development and UI preview without connecting to a live Komari instance, `server.ts` provides a read-only preview mirror of Komari's standard API responses:

```bash
npm run dev
```

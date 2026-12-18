import 'dotenv/config';
import path from 'node:path';
import express from 'express';
import { createServer as createViteServer } from 'vite';

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';
const ROOT_DIR = process.cwd();

const SUPPORTED_TIME_RANGES = [1, 6, 24, 168, 720] as const;

// ============================================================================
// Pure Read-Only Original Komari Backend Preview Mirror
// Mirrors stock Komari API responses (/api/public, /api/me, /api/nodes,
// /api/live, /api/recent/:uuid, /api/records/load, /api/records/ping)
// without introducing any custom backend mutation endpoints.
// ============================================================================

const GB = 1024 * 1024 * 1024;
const TB = 1024 * GB;
const DAY_MS = 86400 * 1000;

interface SeedNodeDefinition {
  uuid: string;
  name: string;
  hostname: string;
  cpu_name: string;
  virtualization: string;
  arch: string;
  cpu_cores: number;
  os: string;
  kernel_version: string;
  gpu_name: string;
  region: string;
  country_code: string;
  mem_total: number;
  swap_total: number;
  disk_total: number;
  group: string;
  tags: string; // Authentic Komari semicolon-separated tags string
  public_remark: string;
  weight: number;
  price: number;
  billing_cycle: number; // days (30=monthly, 90=quarterly, 365=yearly, -1=one-time)
  currency: string;
  expired_in_days: number | null; // null = non-expiring / lifetime
  auto_renewal: boolean;
  online: boolean;
  baseCpu: number;
  baseMemRatio: number;
  baseDiskRatio: number;
  baseSwapRatio: number;
  baseLoad: number;
  baseNetUp: number;
  baseNetDown: number;
  totalUpBase: number;
  totalDownBase: number;
  traffic_limit: number; // bytes (0 = unlimited)
  traffic_limit_type: 'sum' | 'max' | 'min' | 'up' | 'down';
  uptimeSeconds: number;
  baseConnections: number;
  baseLatencyMs: number;
  phaseOffset: number;
}

const BOOT_TIME = Date.now();

const SEED_NODES: SeedNodeDefinition[] = [
  {
    uuid: 'node-fra-01',
    name: 'prod-fra-01',
    hostname: 'fra01.core.nexora.internal',
    cpu_name: 'AMD EPYC 9654 96-Core Processor',
    virtualization: 'KVM',
    arch: 'x86_64',
    cpu_cores: 8,
    os: 'Ubuntu 24.04.1 LTS',
    kernel_version: '6.8.0-49-generic',
    gpu_name: 'None',
    region: 'Frankfurt, DE',
    country_code: 'DE',
    mem_total: 32 * GB,
    swap_total: 4 * GB,
    disk_total: 320 * GB,
    group: 'Core Production',
    tags: 'eu-central;api-gateway;nvme',
    public_remark: 'Primary EU API cluster ingress node',
    weight: 100,
    price: 24.5,
    billing_cycle: 30,
    currency: '€',
    expired_in_days: 19,
    auto_renewal: true,
    online: true,
    baseCpu: 34.2,
    baseMemRatio: 0.56,
    baseDiskRatio: 0.41,
    baseSwapRatio: 0.08,
    baseLoad: 1.82,
    baseNetUp: 14.2 * 1024 * 1024,
    baseNetDown: 9.8 * 1024 * 1024,
    totalUpBase: 4.82 * TB,
    totalDownBase: 3.19 * TB,
    traffic_limit: 10 * TB,
    traffic_limit_type: 'sum',
    uptimeSeconds: 42 * 86400 + 14 * 3600 + 22 * 60,
    baseConnections: 482,
    baseLatencyMs: 11.4,
    phaseOffset: 0.4,
  },
  {
    uuid: 'node-iad-02',
    name: 'prod-iad-02',
    hostname: 'iad02.core.nexora.internal',
    cpu_name: 'AMD EPYC 9654 96-Core Processor',
    virtualization: 'KVM',
    arch: 'x86_64',
    cpu_cores: 16,
    os: 'Debian 12.8 Bookworm',
    kernel_version: '6.1.0-27-amd64',
    gpu_name: 'None',
    region: 'Ashburn, US',
    country_code: 'US',
    mem_total: 64 * GB,
    swap_total: 8 * GB,
    disk_total: 640 * GB,
    group: 'Core Production',
    tags: 'us-east;compute;k8s-worker',
    public_remark: 'North America primary application compute node',
    weight: 95,
    price: 42.0,
    billing_cycle: 30,
    currency: 'USD',
    expired_in_days: 26,
    auto_renewal: true,
    online: true,
    baseCpu: 47.6,
    baseMemRatio: 0.64,
    baseDiskRatio: 0.53,
    baseSwapRatio: 0.12,
    baseLoad: 3.45,
    baseNetUp: 22.4 * 1024 * 1024,
    baseNetDown: 18.6 * 1024 * 1024,
    totalUpBase: 8.14 * TB,
    totalDownBase: 6.45 * TB,
    traffic_limit: 20 * TB,
    traffic_limit_type: 'sum',
    uptimeSeconds: 68 * 86400 + 6 * 3600 + 51 * 60,
    baseConnections: 764,
    baseLatencyMs: 18.2,
    phaseOffset: 1.2,
  },
  {
    uuid: 'node-sin-01',
    name: 'db-sin-01',
    hostname: 'sin01.db.nexora.internal',
    cpu_name: 'Intel Xeon Gold 6430',
    virtualization: 'Bare Metal',
    arch: 'x86_64',
    cpu_cores: 16,
    os: 'Ubuntu 24.04.1 LTS',
    kernel_version: '6.8.0-49-generic',
    gpu_name: 'None',
    region: 'Singapore, SG',
    country_code: 'SG',
    mem_total: 128 * GB,
    swap_total: 16 * GB,
    disk_total: 2 * TB,
    group: 'Database Cluster',
    tags: 'apac;postgresql;bare-metal',
    public_remark: 'APAC transactional database primary instance',
    weight: 90,
    price: 540.0,
    billing_cycle: 365,
    currency: 'USD',
    expired_in_days: 142,
    auto_renewal: false,
    online: true,
    baseCpu: 61.8,
    baseMemRatio: 0.81,
    baseDiskRatio: 0.68,
    baseSwapRatio: 0.24,
    baseLoad: 4.92,
    baseNetUp: 11.1 * 1024 * 1024,
    baseNetDown: 15.9 * 1024 * 1024,
    totalUpBase: 11.4 * TB,
    totalDownBase: 14.2 * TB,
    traffic_limit: 0,
    traffic_limit_type: 'sum',
    uptimeSeconds: 112 * 86400 + 19 * 3600 + 8 * 60,
    baseConnections: 1120,
    baseLatencyMs: 36.5,
    phaseOffset: 2.1,
  },
  {
    uuid: 'node-nrt-01',
    name: 'edge-nrt-01',
    hostname: 'nrt01.edge.nexora.internal',
    cpu_name: 'Ampere Altra Q80-30',
    virtualization: 'KVM',
    arch: 'aarch64',
    cpu_cores: 4,
    os: 'Alpine Linux 3.20',
    kernel_version: '6.6.58-0-virt',
    gpu_name: 'None',
    region: 'Tokyo, JP',
    country_code: 'JP',
    mem_total: 8 * GB,
    swap_total: 2 * GB,
    disk_total: 80 * GB,
    group: 'Edge PoPs',
    tags: 'apac;arm64;cdn-edge',
    public_remark: 'Tokyo edge caching and TLS termination node',
    weight: 85,
    price: 7.5,
    billing_cycle: 30,
    currency: 'USD',
    expired_in_days: 11,
    auto_renewal: true,
    online: true,
    baseCpu: 28.4,
    baseMemRatio: 0.44,
    baseDiskRatio: 0.36,
    baseSwapRatio: 0.04,
    baseLoad: 0.94,
    baseNetUp: 28.7 * 1024 * 1024,
    baseNetDown: 12.3 * 1024 * 1024,
    totalUpBase: 16.9 * TB,
    totalDownBase: 5.3 * TB,
    traffic_limit: 20 * TB,
    traffic_limit_type: 'up',
    uptimeSeconds: 29 * 86400 + 9 * 3600 + 40 * 60,
    baseConnections: 940,
    baseLatencyMs: 24.8,
    phaseOffset: 2.9,
  },
  {
    uuid: 'node-lhr-02',
    name: 'edge-lhr-02',
    hostname: 'lhr02.edge.nexora.internal',
    cpu_name: 'Intel Xeon Platinum 8468',
    virtualization: 'KVM',
    arch: 'x86_64',
    cpu_cores: 4,
    os: 'Debian 12.8 Bookworm',
    kernel_version: '6.1.0-27-amd64',
    gpu_name: 'None',
    region: 'London, UK',
    country_code: 'GB',
    mem_total: 8 * GB,
    swap_total: 2 * GB,
    disk_total: 80 * GB,
    group: 'Edge PoPs',
    tags: 'eu-west;cdn-edge;anycast',
    public_remark: 'London anycast proxy & health prober',
    weight: 80,
    price: 60.0,
    billing_cycle: 365,
    currency: 'USD',
    expired_in_days: 215,
    auto_renewal: true,
    online: true,
    baseCpu: 19.3,
    baseMemRatio: 0.39,
    baseDiskRatio: 0.29,
    baseSwapRatio: 0.02,
    baseLoad: 0.62,
    baseNetUp: 9.4 * 1024 * 1024,
    baseNetDown: 6.1 * 1024 * 1024,
    totalUpBase: 3.41 * TB,
    totalDownBase: 2.18 * TB,
    traffic_limit: 10 * TB,
    traffic_limit_type: 'sum',
    uptimeSeconds: 54 * 86400 + 3 * 3600 + 12 * 60,
    baseConnections: 318,
    baseLatencyMs: 14.1,
    phaseOffset: 3.7,
  },
  {
    uuid: 'node-hel-01',
    name: 'ci-hel-01',
    hostname: 'hel01.ci.nexora.internal',
    cpu_name: 'AMD Ryzen 9 7950X 16-Core',
    virtualization: 'KVM',
    arch: 'x86_64',
    cpu_cores: 12,
    os: 'Ubuntu 22.04.5 LTS',
    kernel_version: '6.5.0-44-generic',
    gpu_name: 'None',
    region: 'Helsinki, FI',
    country_code: 'FI',
    mem_total: 64 * GB,
    swap_total: 8 * GB,
    disk_total: 1000 * GB,
    group: 'Build & CI',
    tags: 'eu-north;runners;docker-build',
    public_remark: 'Container image builder and artifact runner',
    weight: 75,
    price: 29.0,
    billing_cycle: 30,
    currency: 'USD',
    expired_in_days: 6,
    auto_renewal: false,
    online: true,
    baseCpu: 87.4,
    baseMemRatio: 0.72,
    baseDiskRatio: 0.83,
    baseSwapRatio: 0.19,
    baseLoad: 8.64,
    baseNetUp: 7.8 * 1024 * 1024,
    baseNetDown: 19.2 * 1024 * 1024,
    totalUpBase: 2.65 * TB,
    totalDownBase: 7.92 * TB,
    traffic_limit: 12 * TB,
    traffic_limit_type: 'sum',
    uptimeSeconds: 18 * 86400 + 21 * 3600 + 5 * 60,
    baseConnections: 245,
    baseLatencyMs: 21.6,
    phaseOffset: 4.5,
  },
  {
    uuid: 'node-ams-02',
    name: 'db-ams-02',
    hostname: 'ams02.db.nexora.internal',
    cpu_name: 'AMD EPYC 9354 32-Core Processor',
    virtualization: 'KVM',
    arch: 'x86_64',
    cpu_cores: 8,
    os: 'Rocky Linux 9.4',
    kernel_version: '5.14.0-427.el9.x86_64',
    gpu_name: 'None',
    region: 'Amsterdam, NL',
    country_code: 'NL',
    mem_total: 32 * GB,
    swap_total: 4 * GB,
    disk_total: 500 * GB,
    group: 'Database Cluster',
    tags: 'eu-west;replica;analytics',
    public_remark: 'Read-only replica for European telemetry queries',
    weight: 70,
    price: 108.0,
    billing_cycle: 180,
    currency: '€',
    expired_in_days: 48,
    auto_renewal: true,
    online: true,
    baseCpu: 31.1,
    baseMemRatio: 0.58,
    baseDiskRatio: 0.62,
    baseSwapRatio: 0.06,
    baseLoad: 1.54,
    baseNetUp: 6.2 * 1024 * 1024,
    baseNetDown: 8.4 * 1024 * 1024,
    totalUpBase: 2.12 * TB,
    totalDownBase: 4.88 * TB,
    traffic_limit: 15 * TB,
    traffic_limit_type: 'sum',
    uptimeSeconds: 87 * 86400 + 11 * 3600 + 34 * 60,
    baseConnections: 396,
    baseLatencyMs: 13.7,
    phaseOffset: 5.1,
  },
  {
    uuid: 'node-sao-01',
    name: 'edge-sao-01',
    hostname: 'sao01.edge.nexora.internal',
    cpu_name: 'Intel Xeon Silver 4314',
    virtualization: 'KVM',
    arch: 'x86_64',
    cpu_cores: 2,
    os: 'Debian 12.8 Bookworm',
    kernel_version: '6.1.0-25-amd64',
    gpu_name: 'None',
    region: 'São Paulo, BR',
    country_code: 'BR',
    mem_total: 4 * GB,
    swap_total: 1 * GB,
    disk_total: 60 * GB,
    group: 'Edge PoPs',
    tags: 'sa-east;cdn-edge;free-tier',
    public_remark: 'South America regional relay (maintenance)',
    weight: 60,
    price: 0,
    billing_cycle: -1,
    currency: 'USD',
    expired_in_days: null,
    auto_renewal: false,
    online: false,
    baseCpu: 0,
    baseMemRatio: 0,
    baseDiskRatio: 0.48,
    baseSwapRatio: 0,
    baseLoad: 0,
    baseNetUp: 0,
    baseNetDown: 0,
    totalUpBase: 1.15 * TB,
    totalDownBase: 0.94 * TB,
    traffic_limit: 5 * TB,
    traffic_limit_type: 'sum',
    uptimeSeconds: 0,
    baseConnections: 0,
    baseLatencyMs: -1,
    phaseOffset: 5.8,
  },
];

function computeLiveMetricsAt(def: SeedNodeDefinition, nowMs: number) {
  const elapsedSec = Math.max(0, Math.floor((nowMs - BOOT_TIME) / 1000));
  if (!def.online) {
    return {
      uuid: def.uuid,
      cpu: { usage: 0 },
      ram: { total: def.mem_total, used: 0 },
      swap: { total: def.swap_total, used: 0 },
      load: { load1: 0, load5: 0, load15: 0 },
      disk: { total: def.disk_total, used: Math.round(def.disk_total * def.baseDiskRatio) },
      network: {
        up: 0,
        down: 0,
        totalUp: def.totalUpBase,
        totalDown: def.totalDownBase,
      },
      connections: { tcp: 0, udp: 0 },
      uptime: 0,
      process: 0,
      updated_at: new Date(nowMs - 23 * 60 * 1000).toISOString(),
    };
  }

  const t = nowMs / 10000 + def.phaseOffset;
  const waveA = Math.sin(t);
  const waveB = Math.cos(t * 0.43 + def.phaseOffset);

  const cpuUsage = Math.max(
    3,
    Math.min(98, Number((def.baseCpu + waveA * 4.2 + waveB * 2.1).toFixed(1)))
  );
  const memRatio = Math.max(
    0.12,
    Math.min(0.95, def.baseMemRatio + waveB * 0.025)
  );
  const swapRatio = Math.max(0, Math.min(0.85, def.baseSwapRatio + waveA * 0.01));
  const diskRatio = Math.max(0.1, Math.min(0.96, def.baseDiskRatio + 0.001 * Math.sin(t * 0.05)));

  const load1 = Math.max(0.05, Number((def.baseLoad + waveA * 0.32).toFixed(2)));
  const load5 = Math.max(0.05, Number((def.baseLoad + waveB * 0.18).toFixed(2)));
  const load15 = Math.max(0.05, Number((def.baseLoad * 0.96).toFixed(2)));

  const netUp = Math.max(
    120_000,
    Math.round(def.baseNetUp * (1 + waveA * 0.22 + waveB * 0.1))
  );
  const netDown = Math.max(
    90_000,
    Math.round(def.baseNetDown * (1 + waveB * 0.24 - waveA * 0.08))
  );

  const tcp = Math.max(12, Math.round(def.baseConnections * (1 + waveA * 0.08)));
  const udp = Math.max(4, Math.round(tcp * 0.14));

  return {
    uuid: def.uuid,
    cpu: { usage: cpuUsage },
    ram: {
      total: def.mem_total,
      used: Math.round(def.mem_total * memRatio),
    },
    swap: {
      total: def.swap_total,
      used: Math.round(def.swap_total * swapRatio),
    },
    load: { load1, load5, load15 },
    disk: {
      total: def.disk_total,
      used: Math.round(def.disk_total * diskRatio),
    },
    network: {
      up: netUp,
      down: netDown,
      totalUp: Math.round(def.totalUpBase + elapsedSec * def.baseNetUp),
      totalDown: Math.round(def.totalDownBase + elapsedSec * def.baseNetDown),
    },
    connections: { tcp, udp },
    uptime: def.uptimeSeconds + elapsedSec,
    process: 118 + Math.round(def.cpu_cores * 9 + waveA * 6),
    updated_at: new Date(nowMs - 1500).toISOString(),
  };
}

function generateLoadHistory(def: SeedNodeDefinition, hours: number) {
  const pointsCount = hours <= 1 ? 30 : hours <= 6 ? 36 : hours <= 24 ? 48 : hours <= 168 ? 56 : 60;
  const nowMs = Date.now();
  const spanMs = hours * 3600 * 1000;
  const stepMs = spanMs / (pointsCount - 1);

  const records = [];
  for (let i = 0; i < pointsCount; i++) {
    const ts = nowMs - spanMs + i * stepMs;
    const isOfflineGap = !def.online && nowMs - ts < 23 * 60 * 1000;
    const angle = ts / (hours <= 6 ? 600_000 : 3_600_000) + def.phaseOffset;
    const diurnal = Math.sin(angle * 0.7) * 0.6 + Math.cos(angle * 1.35) * 0.4;

    if (isOfflineGap) {
      records.push({
        time: new Date(ts).toISOString(),
        cpu: 0,
        ram: 0,
        ram_total: def.mem_total,
        ram_percent: 0,
        swap: 0,
        disk: Math.round(def.disk_total * def.baseDiskRatio),
        disk_total: def.disk_total,
        disk_percent: Number((def.baseDiskRatio * 100).toFixed(1)),
        load: 0,
        net_in: 0,
        net_out: 0,
        connections: 0,
      });
      continue;
    }

    const baseCpu = def.online ? def.baseCpu : 24.5;
    const baseMem = def.online ? def.baseMemRatio : 0.42;
    const baseLoad = def.online ? def.baseLoad : 0.75;
    const baseUp = def.online ? def.baseNetUp : 4.2 * 1024 * 1024;
    const baseDown = def.online ? def.baseNetDown : 3.4 * 1024 * 1024;

    const cpu = Math.max(2, Math.min(99, Number((baseCpu + diurnal * 11.5).toFixed(1))));
    const memRatio = Math.max(0.12, Math.min(0.96, baseMem + diurnal * 0.055));
    const diskDrift = (i / pointsCount - 0.5) * 0.025;
    const diskRatio = Math.max(0.08, Math.min(0.96, def.baseDiskRatio + diskDrift));
    const load = Math.max(0.05, Number((baseLoad + diurnal * (baseLoad * 0.28)).toFixed(2)));
    const netIn = Math.max(80_000, Math.round(baseDown * (1 + diurnal * 0.35)));
    const netOut = Math.max(80_000, Math.round(baseUp * (1 + diurnal * 0.32)));
    const connections = Math.max(10, Math.round((def.baseConnections || 180) * (1 + diurnal * 0.16)));

    records.push({
      time: new Date(ts).toISOString(),
      cpu,
      ram: Math.round(def.mem_total * memRatio),
      ram_total: def.mem_total,
      ram_percent: Number((memRatio * 100).toFixed(1)),
      swap: Math.round(def.swap_total * Math.max(0, def.baseSwapRatio + diurnal * 0.03)),
      disk: Math.round(def.disk_total * diskRatio),
      disk_total: def.disk_total,
      disk_percent: Number((diskRatio * 100).toFixed(1)),
      load,
      net_in: netIn,
      net_out: netOut,
      connections,
    });
  }
  return records;
}

function generatePingHistory(def: SeedNodeDefinition, hours: number) {
  const probeDefs = [
    { id: 1, name: 'Cloudflare Anycast', type: 'icmp', target: '1.1.1.1', offset: 0 },
    { id: 2, name: 'Frankfurt IX Probe', type: 'tcping', target: 'fra-ix.probe.net:443', offset: 9.2 },
    { id: 3, name: 'US-East Core Relay', type: 'icmp', target: 'iad-core.probe.net', offset: 14.5 },
    { id: 4, name: 'Tokyo IX Relay', type: 'tcping', target: 'nrt-ix.probe.net:443', offset: 21.8 },
  ];
  const pointsPerTask = hours <= 1 ? 24 : 36;
  const nowMs = Date.now();
  const spanMs = hours * 3600 * 1000;
  const stepMs = spanMs / Math.max(1, pointsPerTask - 1);

  const records: Array<{ task_id: number; time: string; value: number; client: string }> = [];
  const tasks = [];

  for (const probe of probeDefs) {
    const validVals: number[] = [];
    let dropped = 0;
    let latestVal = -1;

    for (let i = 0; i < pointsPerTask; i++) {
      const ts = nowMs - spanMs + i * stepMs;
      const isOfflineGap = !def.online && nowMs - ts < 23 * 60 * 1000;
      const isSimulatedDrop =
        def.uuid === 'node-hel-01' && probe.id === 3 && (i === 11 || i === 24);

      const macroWave = Math.sin(ts / 900_000 + def.phaseOffset + probe.id) * 2.4;
      const microJitter =
        Math.sin(ts / 4_500 + def.phaseOffset * 2.1 + probe.id * 1.3) * 1.15 +
        Math.cos(ts / 11_000 + def.phaseOffset * 0.9 + probe.id * 0.7) * 0.65;
      const base = def.baseLatencyMs > 0 ? def.baseLatencyMs : 28.0;
      const val =
        isOfflineGap || isSimulatedDrop
          ? -1
          : Number(Math.max(1.2, base + probe.offset + macroWave + microJitter).toFixed(1));

      if (val < 0) {
        dropped += 1;
      } else {
        validVals.push(val);
      }
      latestVal = val;

      records.push({
        task_id: probe.id,
        time: new Date(ts).toISOString(),
        value: val,
        client: def.uuid,
      });
    }

    const sorted = [...validVals].sort((a, b) => a - b);
    const avg =
      validVals.length > 0
        ? Number((validVals.reduce((a, b) => a + b, 0) / validVals.length).toFixed(1))
        : 0;

    tasks.push({
      id: probe.id,
      name: probe.name,
      type: probe.type,
      target: probe.target,
      interval: 60,
      loss: Number(((dropped / pointsPerTask) * 100).toFixed(1)),
      min: sorted.length > 0 ? sorted[0] : 0,
      max: sorted.length > 0 ? sorted[sorted.length - 1] : 0,
      avg,
      latest: latestVal >= 0 ? latestVal : 0,
      p50: sorted.length > 0 ? sorted[Math.floor(sorted.length * 0.5)] : 0,
      p99: sorted.length > 0 ? sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.99))] : 0,
      total: pointsPerTask,
    });
  }

  return { count: records.length, tasks, records };
}

function generateCpuStealSamples(def: SeedNodeDefinition, fromMs: number, toMs: number) {
  const intervalMs = 120_000;
  const maxIntervals = 720;
  const rawSpan = Math.max(intervalMs, toMs - fromMs);
  const startMs = Math.max(fromMs, toMs - maxIntervals * intervalMs);
  const alignedStart = Math.floor(startMs / intervalMs) * intervalMs;
  const baseSteal =
    def.uuid === 'node-hel-01'
      ? 2.45
      : def.uuid === 'node-iad-02'
        ? 0.58
        : def.uuid === 'node-sin-01'
          ? 0.12
          : 0.34;

  const samples: Array<{ from: number; time: number; value: number }> = [];
  const nowMs = Date.now();

  for (let t = alignedStart; t + intervalMs <= toMs; t += intervalMs) {
    const end = t + intervalMs;
    if (end < fromMs) continue;
    // Honest gap during offline window
    if (!def.online && nowMs - end < 23 * 60 * 1000) continue;

    const wave =
      Math.sin(t / 720_000 + def.phaseOffset) * 0.45 +
      Math.cos(t / 290_000 + def.phaseOffset * 1.7) * 0.25;
    const spike =
      def.uuid === 'node-hel-01' && Math.sin(t / 1_500_000) > 0.72 ? 1.4 : 0;
    const val = Math.max(
      0.02,
      Math.min(18, Number((baseSteal + wave * (baseSteal * 0.55) + spike).toFixed(2)))
    );

    samples.push({
      from: t,
      time: end,
      value: val,
    });
  }

  return { intervalMs, spanMs: rawSpan, samples };
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);

  // Original Komari read-only API endpoints
  app.get('/api/public', (_req, res) => {
    res.json({
      status: 'success',
      message: '',
      data: {
        sitename: 'Nexora',
        description: 'Infrastructure at a Glance.',
        theme: 'nexora',
        theme_settings: {
          defaultTheme: 'light',
          defaultServerView: 'cards',
          earthViewMode: 'earth',
          offlineNodesLast: false,
          showLatencyMonitor: true,
          homePingLineCount: 'all',
          homePingTaskOrder: '[]',
          pingNetworkOrder: '',
          enableCpuSteal: true,
          cpuStealMultiplier: 10,
          cpuStealDefaultVisible: true,
          showNodePrice: true,
          showNodeTags: true,
          showExpenseSummary: true,
          refreshIntervalSeconds: 3,
          brandTagline: 'Infrastructure at a Glance.',
        },
        supported_time_ranges: [...SUPPORTED_TIME_RANGES],
        ping_record_preserve_time: 720,
        komari_version: '1.0.8',
      },
    });
  });

  app.get('/api/me', (_req, res) => {
    res.json({
      logged_in: false,
      username: 'Guest',
    });
  });

  app.get('/api/nodes', (_req, res) => {
    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();

    const nodes = SEED_NODES.map((n) => {
      const live = computeLiveMetricsAt(n, nowMs);
      return {
        uuid: n.uuid,
        name: n.name,
        hostname: n.hostname,
        cpu_name: n.cpu_name,
        virtualization: n.virtualization,
        arch: n.arch,
        cpu_cores: n.cpu_cores,
        os: n.os,
        kernel_version: n.kernel_version,
        gpu_name: n.gpu_name,
        region: n.region,
        country_code: n.country_code,
        mem_total: n.mem_total,
        swap_total: n.swap_total,
        disk_total: n.disk_total,
        group: n.group,
        tags: n.tags,
        public_remark: n.public_remark,
        weight: n.weight,
        price: n.price,
        billing_cycle: n.billing_cycle,
        currency: n.currency,
        expired_at:
          n.expired_in_days !== null
            ? new Date(nowMs + n.expired_in_days * DAY_MS).toISOString()
            : null,
        auto_renewal: n.auto_renewal,
        traffic_limit: n.traffic_limit,
        traffic_limit_type: n.traffic_limit_type,
        interfaces: [
          {
            name: 'eth0',
            speed_mbps: n.virtualization === 'Bare Metal' ? 10000 : 1000,
            rx_bytes: live.network.totalDown,
            tx_bytes: live.network.totalUp,
            status: n.online ? ('up' as const) : ('down' as const),
          },
          {
            name: 'wg0',
            speed_mbps: 1000,
            rx_bytes: Math.round(live.network.totalDown * 0.14),
            tx_bytes: Math.round(live.network.totalUp * 0.12),
            status: n.online ? ('up' as const) : ('down' as const),
          },
        ],
        created_at: '2026-02-14T08:00:00.000Z',
        updated_at: n.online ? nowIso : new Date(nowMs - 23 * 60 * 1000).toISOString(),
      };
    });

    res.json({
      status: 'success',
      message: '',
      data: nodes,
    });
  });

  app.get('/api/live', (_req, res) => {
    const nowMs = Date.now();
    const online: string[] = [];
    const data: Record<string, ReturnType<typeof computeLiveMetricsAt>> = {};

    for (const def of SEED_NODES) {
      if (def.online) online.push(def.uuid);
      data[def.uuid] = computeLiveMetricsAt(def, nowMs);
    }

    res.json({
      status: 'success',
      message: '',
      data: {
        online,
        data,
        server_time: new Date(nowMs).toISOString(),
      },
    });
  });

  app.get('/api/recent/:uuid', (req, res) => {
    const uuid = String(req.params.uuid || '');
    const def = SEED_NODES.find((n) => n.uuid === uuid);
    if (!def) {
      res.status(404).json({ status: 'error', message: 'Node not found.', data: null });
      return;
    }

    const nowMs = Date.now();
    const samples = Array.from({ length: 12 }, (_, i) =>
      computeLiveMetricsAt(def, nowMs - (11 - i) * 5000)
    );
    res.json({ status: 'success', message: '', data: samples });
  });

  app.get('/api/records/load', (req, res) => {
    const uuid = typeof req.query.uuid === 'string' ? req.query.uuid : '';
    const hoursRaw = Number(req.query.hours ?? 24);
    const hours = SUPPORTED_TIME_RANGES.includes(hoursRaw as (typeof SUPPORTED_TIME_RANGES)[number])
      ? hoursRaw
      : 24;

    if (uuid === 'fleet' || !uuid) {
      const allHistories = SEED_NODES.map((n) => generateLoadHistory(n, hours));
      const length = allHistories[0]?.length ?? 0;
      const aggregate = [];

      for (let i = 0; i < length; i++) {
        let cpuSum = 0;
        let onlineCount = 0;
        let ramUsed = 0;
        let ramTotal = 0;
        let diskUsed = 0;
        let diskTotal = 0;
        let loadSum = 0;
        let netIn = 0;
        let netOut = 0;
        let connections = 0;

        for (const hist of allHistories) {
          const p = hist[i];
          if (!p) continue;
          ramTotal += p.ram_total;
          diskTotal += p.disk_total;
          diskUsed += p.disk;
          if (p.cpu > 0 || p.ram > 0) {
            cpuSum += p.cpu;
            ramUsed += p.ram;
            loadSum += p.load;
            netIn += p.net_in;
            netOut += p.net_out;
            connections += p.connections;
            onlineCount += 1;
          }
        }

        aggregate.push({
          time: allHistories[0][i].time,
          cpu: onlineCount > 0 ? Number((cpuSum / onlineCount).toFixed(1)) : 0,
          ram: ramUsed,
          ram_total: ramTotal,
          ram_percent: ramTotal > 0 ? Number(((ramUsed / ramTotal) * 100).toFixed(1)) : 0,
          swap: 0,
          disk: diskUsed,
          disk_total: diskTotal,
          disk_percent: diskTotal > 0 ? Number(((diskUsed / diskTotal) * 100).toFixed(1)) : 0,
          load: onlineCount > 0 ? Number((loadSum / onlineCount).toFixed(2)) : 0,
          net_in: netIn,
          net_out: netOut,
          connections,
        });
      }

      res.json({ status: 'success', message: '', data: { records: aggregate } });
      return;
    }

    const def = SEED_NODES.find((n) => n.uuid === uuid);
    if (!def) {
      res.status(404).json({ status: 'error', message: 'Node not found.', data: null });
      return;
    }

    res.json({
      status: 'success',
      message: '',
      data: { records: generateLoadHistory(def, hours) },
    });
  });

  app.get('/api/records/ping', (req, res) => {
    const uuid = typeof req.query.uuid === 'string' ? req.query.uuid : SEED_NODES[0].uuid;
    const hoursRaw = Number(req.query.hours ?? 6);
    const hours = SUPPORTED_TIME_RANGES.includes(hoursRaw as (typeof SUPPORTED_TIME_RANGES)[number])
      ? hoursRaw
      : 6;

    const def = SEED_NODES.find((n) => n.uuid === uuid);
    if (!def) {
      res.status(404).json({ status: 'error', message: 'Node not found.', data: null });
      return;
    }

    res.json({
      status: 'success',
      message: '',
      data: generatePingHistory(def, hours),
    });
  });

  // Companion `komari-plugin-cpu-steal-monitor` preview endpoints
  app.get('/api/plugin/cpu-steal-monitor/v1/history', (req, res) => {
    const uuid = typeof req.query.uuid === 'string' ? req.query.uuid : '';
    const def = SEED_NODES.find((n) => n.uuid === uuid);
    if (!def) {
      res.status(404).json({ error: 'Node not found' });
      return;
    }

    const nowMs = Date.now();
    const toMs = Number(req.query.to) || nowMs;
    const fromMs = Number(req.query.from) || toMs - 24 * 3600 * 1000;
    const { samples } = generateCpuStealSamples(def, fromMs, toMs);

    res.json({
      schemaVersion: 1,
      uuid: def.uuid,
      intervalSeconds: 120,
      samples,
    });
  });

  app.get('/api/plugin/cpu-steal-monitor/v1/summary', (req, res) => {
    const rawUuids = typeof req.query.uuids === 'string' ? req.query.uuids : '';
    const requestedUuids = rawUuids
      .split(',')
      .map((u) => u.trim())
      .filter(Boolean);
    const targetNodes =
      requestedUuids.length > 0
        ? SEED_NODES.filter((n) => requestedUuids.includes(n.uuid))
        : SEED_NODES;

    const nowMs = Date.now();
    const toMs = Number(req.query.to) || nowMs;
    const fromMs = Number(req.query.from) || toMs - 3600 * 1000;

    const nodes = targetNodes.map((def) => {
      const { samples } = generateCpuStealSamples(def, fromMs, toMs);
      const values = samples.map((s) => s.value);
      const latest = values.length > 0 ? values[values.length - 1] : null;
      const average =
        values.length > 0
          ? Number((values.reduce((a, b) => a + b, 0) / values.length).toFixed(2))
          : null;
      const max = values.length > 0 ? Math.max(...values) : null;
      const observedSeconds = samples.length * 120;
      const expectedSeconds = Math.max(120, Math.round((toMs - fromMs) / 1000));
      return {
        uuid: def.uuid,
        latest,
        average,
        max,
        sampleCount: samples.length,
        observedSeconds,
        coverageRatio: Number(Math.min(1, observedSeconds / expectedSeconds).toFixed(2)),
      };
    });

    res.json({
      schemaVersion: 1,
      intervalSeconds: 120,
      nodes,
    });
  });

  if (!IS_PROD) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(ROOT_DIR, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Nexora Komari display theme preview running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Nexora server:', err);
  process.exit(1);
});

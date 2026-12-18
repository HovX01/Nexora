import test from 'node:test';
import assert from 'node:assert/strict';
import {
  aggregateFleetLoadHistory,
  alignStealToTimeline,
  buildPingChartSeries,
  buildPingTaskSummaries,
  canViewExpenseSummary,
  computeFleetExpenseSummary,
  computeFleetStats,
  computeMonthlyNormalizedPrice,
  computeNodeTrafficUsage,
  computeProbeJitterMs,
  computeRegionSummaries,
  computeYearlyNormalizedPrice,
  deriveTelemetryAlerts,
  extractCountryCode,
  extractUniqueGroups,
  extractUniqueTags,
  filterAndSortServers,
  formatBillingCycleShort,
  formatBytes,
  formatCurrencyValue,
  formatExpirationInfo,
  formatLatencyMs,
  formatNodePriceDisplay,
  formatPercent,
  formatRelativeHeartbeat,
  formatShortCpuName,
  formatShortOsName,
  formatSpeed,
  formatUptime,
  getCountryDisplayName,
  getLatencyRangePosition,
  interpolateNetSamples,
  interpolateNullableSeries,
  mergeHistoryWithLiveSamples,
  mergeNodesWithLive,
  normalizePingHistoryResponse,
  parseCpuStealMultiplier,
  parseHomePingLineCount,
  parseHomePingTaskOrder,
  parseNodeTags,
  scaleStealForChart,
  selectHomePingTasks,
} from './telemetry';
import type { KomariLiveMetrics, KomariNode } from '../types/komari';
import { normalizeLoadHistoryRecord, parseKomariLivePayload } from '../services/komariApi';

const GB = 1024 * 1024 * 1024;

const mockNodes: KomariNode[] = [
  {
    uuid: 'n1',
    name: 'prod-fra-01',
    hostname: 'fra01.internal',
    cpu_name: 'AMD EPYC',
    virtualization: 'KVM',
    arch: 'x86_64',
    cpu_cores: 8,
    os: 'Ubuntu 24.04',
    kernel_version: '6.8.0',
    gpu_name: 'None',
    region: 'Frankfurt, DE',
    country_code: 'DE',
    mem_total: 16 * GB,
    swap_total: 4 * GB,
    disk_total: 200 * GB,
    group: 'Core Production',
    tags: 'eu-central;nvme;<TRD:1>',
    public_remark: '',
    weight: 100,
    price: 20,
    billing_cycle: 30,
    currency: '$',
    expired_at: '2026-12-20T00:00:00.000Z',
    auto_renewal: true,
    ipv4: '185.204.42.18',
    created_at: '2026-01-01T00:00:00.000Z',
    updated_at: '2026-12-08T05:50:00.000Z',
  },
  {
    uuid: 'n2',
    name: 'ci-hel-01',
    hostname: 'hel01.internal',
    cpu_name: 'AMD Ryzen 9',
    virtualization: 'KVM',
    arch: 'x86_64',
    cpu_cores: 12,
    os: 'Ubuntu 22.04',
    kernel_version: '6.5.0',
    gpu_name: 'None',
    region: 'Helsinki, FI',
    country_code: 'FI',
    mem_total: 32 * GB,
    swap_total: 4 * GB,
    disk_total: 500 * GB,
    group: 'Build & CI',
    tags: ['eu-north', 'runners'],
    public_remark: '',
    weight: 80,
    price: 120,
    billing_cycle: 365,
    currency: 'USD',
    expired_at: '2026-12-12T00:00:00.000Z',
    auto_renewal: false,
    created_at: '2026-01-01T00:00:00.000Z',
    updated_at: '2026-12-08T05:50:00.000Z',
  },
  {
    uuid: 'n3',
    name: 'edge-sao-01',
    hostname: 'sao01.internal',
    cpu_name: 'Intel Xeon',
    virtualization: 'KVM',
    arch: 'x86_64',
    cpu_cores: 2,
    os: 'Debian 12',
    kernel_version: '6.1.0',
    gpu_name: 'None',
    region: 'São Paulo, BR',
    country_code: 'BR',
    mem_total: 4 * GB,
    swap_total: 1 * GB,
    disk_total: 60 * GB,
    group: 'Edge PoPs',
    tags: 'sa-east;free-tier',
    public_remark: '',
    weight: 60,
    price: 0,
    billing_cycle: -1,
    currency: 'USD',
    expired_at: null,
    auto_renewal: false,
    created_at: '2026-01-01T00:00:00.000Z',
    updated_at: '2026-12-08T05:20:00.000Z',
  },
];

const mockLive: Record<string, KomariLiveMetrics> = {
  n1: {
    uuid: 'n1',
    cpu: { usage: 30 },
    ram: { total: 16 * GB, used: 8 * GB },
    swap: { total: 4 * GB, used: 0 },
    load: { load1: 1.5, load5: 1.2, load15: 1.0 },
    disk: { total: 200 * GB, used: 80 * GB },
    network: { up: 1024 * 1024, down: 2 * 1024 * 1024, totalUp: 10 * GB, totalDown: 20 * GB },
    connections: { tcp: 100, udp: 10 },
    uptime: 90000,
    process: 120,
    updated_at: '2026-12-08T05:54:00.000Z',
  },
  n2: {
    uuid: 'n2',
    cpu: { usage: 90 },
    ram: { total: 32 * GB, used: 28 * GB },
    swap: { total: 4 * GB, used: 1 * GB },
    load: { load1: 6.5, load5: 5.5, load15: 4.5 },
    disk: { total: 500 * GB, used: 420 * GB },
    network: { up: 3 * 1024 * 1024, down: 4 * 1024 * 1024, totalUp: 5 * GB, totalDown: 8 * GB },
    connections: { tcp: 200, udp: 20 },
    uptime: 3600,
    process: 200,
    updated_at: '2026-12-08T05:54:00.000Z',
  },
};

test('formatting helpers handle bytes, speeds, uptime, percent, heartbeat, and currencies', () => {
  assert.equal(formatBytes(0), '0 B');
  assert.equal(formatBytes(1024), '1.0 KB');
  assert.equal(formatBytes(2 * GB, 1), '2.0 GB');
  assert.equal(formatSpeed(1024 * 1024), '1.0 MB/s');
  assert.equal(formatPercent(45.67, 1), '45.7%');
  assert.equal(formatPercent(150, 1), '100.0%');
  assert.equal(formatUptime(0), 'Offline');
  assert.equal(formatUptime(90000), '1d 1h');
  assert.equal(formatCurrencyValue(125, 'USD'), '$125.00');
  assert.equal(formatCurrencyValue(1500.5, '€'), '€1,500.50');
  assert.equal(formatCurrencyValue(18000, 'JPY'), '¥18,000');
  assert.equal(formatCurrencyValue(-50, 'USD'), '$0.00');

  const now = Date.parse('2026-12-08T05:55:00.000Z');
  assert.equal(formatRelativeHeartbeat('2026-12-08T05:54:55.000Z', now), 'Just now');
  assert.equal(formatRelativeHeartbeat('2026-12-08T05:50:00.000Z', now), '5m ago');
});

test('Komari tag parsing, per-node pricing, expiry formatting, and fleet expenses', () => {
  assert.deepEqual(parseNodeTags('eu-central;nvme;<TRD:1>;eu-central'), ['eu-central', 'nvme']);
  assert.deepEqual(parseNodeTags(['apac', 'cdn-edge']), ['apac', 'cdn-edge']);

  assert.equal(computeMonthlyNormalizedPrice(20, 30), 20);
  assert.equal(computeYearlyNormalizedPrice(20, 30), 240);
  assert.equal(computeMonthlyNormalizedPrice(120, 365), 10);
  assert.equal(computeYearlyNormalizedPrice(120, 365), 120);
  assert.equal(computeMonthlyNormalizedPrice(90, 90), 30);
  assert.equal(computeYearlyNormalizedPrice(90, 90), 360);
  assert.equal(computeMonthlyNormalizedPrice(60, 180), 10);
  assert.equal(computeYearlyNormalizedPrice(60, 180), 120);
  assert.equal(computeMonthlyNormalizedPrice(240, 730), 10);
  assert.equal(computeYearlyNormalizedPrice(240, 730), 120);
  assert.equal(computeMonthlyNormalizedPrice(360, 1095), 10);
  assert.equal(computeYearlyNormalizedPrice(360, 1095), 120);
  assert.equal(computeMonthlyNormalizedPrice(0, -1), 0);
  assert.equal(formatBillingCycleShort(180), '/6mo');
  assert.equal(formatBillingCycleShort(730), '/2yr');
  assert.equal(formatBillingCycleShort(1095), '/3yr');

  assert.deepEqual(formatNodePriceDisplay(24.5, '$', 30), {
    main: '$24.50',
    cycle: '/mo',
    isFree: false,
  });
  assert.deepEqual(formatNodePriceDisplay(60, '€', 180), {
    main: '€60.00',
    cycle: '/6mo',
    isFree: false,
  });
  assert.deepEqual(formatNodePriceDisplay(0, 'USD', -1), {
    main: 'Free',
    cycle: 'lifetime',
    isFree: true,
  });

  const now = Date.parse('2026-12-08T00:00:00.000Z');
  assert.equal(formatExpirationInfo('2026-12-12T00:00:00.000Z', false, now).tone, 'warning');
  assert.equal(formatExpirationInfo('2026-12-20T00:00:00.000Z', true, now).text, 'Auto · 12d');
  assert.equal(formatExpirationInfo(null, false, now).text, 'No expiry');

  const servers = mergeNodesWithLive(mockNodes, ['n1', 'n2'], mockLive);
  const summary = computeFleetExpenseSummary(servers);
  assert.equal(summary.monthlyTotal, 30); // 20/mo + (120/yr -> 10/mo)
  assert.equal(summary.yearlyTotal, 360);
  assert.equal(summary.currency, 'USD');
  assert.equal(summary.hasCurrencyConversion, false);
  assert.equal(summary.byCurrency.length, 1);
  assert.equal(summary.pricedNodesCount, 2);
  assert.equal(summary.freeNodesCount, 1);

  // Mixed currency ($ + €) converts accurately to unified $ USD total while preserving native breakdown
  const mixedNodes: KomariNode[] = [
    { ...mockNodes[0], uuid: 'm1', price: 120, billing_cycle: 365, currency: '$' }, // $10/mo, $120/yr
    { ...mockNodes[1], uuid: 'm2', price: 60, billing_cycle: 180, currency: '€' }, // €10/mo, €120/yr
    { ...mockNodes[1], uuid: 'm3', price: 15, billing_cycle: 30, currency: '€' }, // €15/mo, €180/yr
  ];
  const mixedSummary = computeFleetExpenseSummary(mergeNodesWithLive(mixedNodes, [], {}));
  assert.equal(mixedSummary.currency, 'USD');
  assert.equal(mixedSummary.hasCurrencyConversion, true);
  assert.equal(mixedSummary.monthlyTotal, 37); // $10 + (€25 * 1.08 = $27) = $37.00/mo
  assert.equal(mixedSummary.yearlyTotal, 444); // $120 + (€300 * 1.08 = $324) = $444.00/yr
  assert.equal(mixedSummary.byCurrency.length, 2);
  assert.equal(mixedSummary.byCurrency[0].currency, 'USD'); // USD sorted first
  const eurEntry = mixedSummary.byCurrency.find((c) => c.currency === 'EUR');
  const usdEntry = mixedSummary.byCurrency.find((c) => c.currency === 'USD');
  assert.ok(eurEntry && usdEntry);
  assert.equal(eurEntry.monthlyTotal, 25); // 10 + 15
  assert.equal(eurEntry.yearlyTotal, 300); // 120 + 180
  assert.equal(usdEntry.monthlyTotal, 10);
  assert.equal(usdEntry.yearlyTotal, 120);
  assert.deepEqual(extractUniqueTags(servers), [
    'eu-central',
    'eu-north',
    'free-tier',
    'nvme',
    'runners',
    'sa-east',
  ]);
});

test('mergeNodesWithLive, computeFleetStats, filtering by tag, and price sorting', () => {
  const servers = mergeNodesWithLive(mockNodes, ['n1', 'n2'], mockLive);
  const stats = computeFleetStats(servers);
  assert.equal(stats.totalServers, 3);
  assert.equal(stats.onlineServers, 2);
  assert.equal(stats.offlineServers, 1);
  assert.deepEqual(extractUniqueGroups(servers), [
    'Build & CI',
    'Core Production',
    'Edge PoPs',
  ]);

  const byTag = filterAndSortServers(servers, {
    search: '',
    status: 'all',
    group: 'all',
    tag: 'nvme',
    sortBy: 'name',
    sortDir: 'asc',
  });
  assert.equal(byTag.length, 1);
  assert.equal(byTag[0].node.uuid, 'n1');

  const fixedOrder = filterAndSortServers(servers, {
    search: '',
    status: 'all',
    group: 'all',
    tag: 'all',
    sortBy: 'default',
    sortDir: 'asc',
  });
  assert.deepEqual(
    fixedOrder.map((s) => s.node.uuid),
    ['n1', 'n2', 'n3']
  );

  const byPriceDesc = filterAndSortServers(servers, {
    search: '',
    status: 'all',
    group: 'all',
    tag: 'all',
    sortBy: 'price',
    sortDir: 'desc',
  });
  assert.deepEqual(
    byPriceDesc.map((s) => s.node.uuid),
    ['n1', 'n2', 'n3']
  );
});

test('deriveTelemetryAlerts flags offline nodes and resource thresholds accurately', () => {
  const servers = mergeNodesWithLive(mockNodes, ['n1', 'n2'], mockLive);
  const alerts = deriveTelemetryAlerts(servers, new Set(['offline-n3']));

  const offlineAlert = alerts.find((a) => a.id === 'offline-n3');
  assert.ok(offlineAlert);
  assert.equal(offlineAlert.severity, 'critical');
  assert.equal(offlineAlert.acknowledged, true);

  const cpuAlert = alerts.find((a) => a.id === 'cpu-n2');
  assert.ok(cpuAlert);
  assert.equal(cpuAlert.severity, 'critical');
});

test('canViewExpenseSummary allows authenticated admins and blocks guests', () => {
  assert.equal(canViewExpenseSummary(null), false);
  assert.equal(canViewExpenseSummary(undefined), false);
  assert.equal(canViewExpenseSummary({ logged_in: false, username: 'Guest' }), false);
  assert.equal(canViewExpenseSummary({ logged_in: true, username: 'admin' }), true);
});

test('formatShortCpuName strips boilerplate suffixes while keeping model identifiers', () => {
  assert.equal(formatShortCpuName('AMD EPYC 9654 96-Core Processor'), 'AMD EPYC 9654');
  assert.equal(formatShortCpuName('Intel(R) Xeon(R) Gold 6430 CPU @ 2.10GHz'), 'Intel Xeon Gold 6430');
  assert.equal(formatShortCpuName('Ampere Altra Q80-30'), 'Ampere Altra Q80-30');
  assert.equal(formatShortCpuName(''), 'Unknown CPU');
});

test('parseKomariLivePayload normalizes stock Komari WebSocket /api/clients envelopes', () => {
  const wsEnvelope = {
    status: 'success',
    data: {
      online: ['n1'],
      data: {
        n1: mockLive.n1,
      },
    },
  };
  const parsed = parseKomariLivePayload(wsEnvelope);
  assert.ok(parsed);
  assert.deepEqual(parsed.online, ['n1']);
  assert.equal(parsed.data.n1.cpu.usage, 30);
  assert.ok(parsed.server_time.length > 0);
  assert.equal(parseKomariLivePayload({ status: 'success', data: {} }), null);
});

test('normalizeLoadHistoryRecord and aggregateFleetLoadHistory handle stock Komari records', () => {
  const recA = normalizeLoadHistoryRecord(
    {
      time: '2026-12-08T10:02:00.000Z',
      cpu: 40,
      ram: 8 * GB,
      ram_total: 16 * GB,
      disk: 50 * GB,
      net_in: 10 * 1024 * 1024,
      net_out: 4 * 1024 * 1024,
      load: 1.5,
    },
    { diskTotal: 100 * GB }
  );
  const recB = normalizeLoadHistoryRecord(
    {
      time: '2026-12-08T10:03:00.000Z',
      cpu: 60,
      ram: 24 * GB,
      ram_total: 32 * GB,
      disk: 80 * GB,
      disk_total: 200 * GB,
      net_in: 20 * 1024 * 1024,
      net_out: 6 * 1024 * 1024,
      load: 2.5,
    }
  );
  assert.ok(recA && recB);
  assert.equal(recA.ram_percent, 50);
  assert.equal(recA.disk_percent, 50);
  assert.equal(recB.ram_percent, 75);

  const fleet = aggregateFleetLoadHistory([[recA], [recB]], 24);
  assert.equal(fleet.length, 1);
  assert.equal(fleet[0].cpu, 50); // average of 40 and 60
  assert.equal(fleet[0].ram_percent, 66.7); // (8+24)/(16+32) = 32/48
  assert.equal(fleet[0].net_in, 30 * 1024 * 1024); // summed across nodes
  assert.equal(fleet[0].net_out, 10 * 1024 * 1024);
});

test('mergeHistoryWithLiveSamples updates trailing bucket live and streams in Live mode', () => {
  const baseRec = {
    ram: 8 * GB,
    ram_total: 16 * GB,
    ram_percent: 50,
    swap: 0,
    disk: 50 * GB,
    disk_total: 100 * GB,
    disk_percent: 50,
    load: 1.2,
    net_in: 10 * 1024 * 1024,
    net_out: 5 * 1024 * 1024,
    connections: 10,
  };

  const history = [
    { ...baseRec, time: '2026-12-08T10:00:00.000Z', cpu: 30 },
    { ...baseRec, time: '2026-12-08T10:15:00.000Z', cpu: 35 },
  ];
  const liveSameBucket = [
    { ...baseRec, time: '2026-12-08T10:16:03.000Z', cpu: 48.5, net_out: 22 * 1024 * 1024 },
  ];
  const liveNextBucket = [
    ...liveSameBucket,
    { ...baseRec, time: '2026-12-08T10:31:00.000Z', cpu: 62.0, net_out: 35 * 1024 * 1024 },
  ];

  // Same 15-minute bucket on 24h view updates trailing point in place
  const updatedTrailing = mergeHistoryWithLiveSamples(history, liveSameBucket, 24);
  assert.equal(updatedTrailing.length, 2);
  assert.equal(updatedTrailing[1].cpu, 48.5);
  assert.equal(updatedTrailing[1].net_out, 22 * 1024 * 1024);

  // Advancing into next bucket appends a new point cleanly
  const rolledForward = mergeHistoryWithLiveSamples(history, liveNextBucket, 24);
  assert.equal(rolledForward.length, 3);
  assert.equal(rolledForward[2].cpu, 62.0);

  // Live mode (hours === 0) returns the raw live stream directly
  const liveStream = mergeHistoryWithLiveSamples(history, liveNextBucket, 0);
  assert.equal(liveStream.length, 2);
  assert.equal(liveStream[0].cpu, 48.5);
  assert.equal(liveStream[1].cpu, 62.0);
});

test('computeNodeTrafficUsage handles all Komari traffic_limit_type rules and unlimited plans', () => {
  const TB = 1024 * GB;
  const sumUsage = computeNodeTrafficUsage(4 * TB, 3 * TB, 10 * TB, 'sum');
  assert.equal(sumUsage.hasLimit, true);
  assert.equal(sumUsage.usedBytes, 7 * TB);
  assert.equal(sumUsage.percent, 70);

  const upUsage = computeNodeTrafficUsage(4 * TB, 3 * TB, 10 * TB, 'up');
  assert.equal(upUsage.usedBytes, 4 * TB);
  assert.equal(upUsage.percent, 40);

  const downUsage = computeNodeTrafficUsage(4 * TB, 3 * TB, 10 * TB, 'down');
  assert.equal(downUsage.usedBytes, 3 * TB);
  assert.equal(downUsage.percent, 30);

  const maxUsage = computeNodeTrafficUsage(4 * TB, 6 * TB, 10 * TB, 'max');
  assert.equal(maxUsage.usedBytes, 6 * TB);
  assert.equal(maxUsage.percent, 60);

  const minUsage = computeNodeTrafficUsage(4 * TB, 6 * TB, 10 * TB, 'min');
  assert.equal(minUsage.usedBytes, 4 * TB);
  assert.equal(minUsage.percent, 40);

  const unlimited = computeNodeTrafficUsage(4 * TB, 6 * TB, 0, 'sum');
  assert.equal(unlimited.hasLimit, false);
  assert.equal(unlimited.percent, null);
  assert.equal(unlimited.combinedTotal, 10 * TB);

  // Snake_case total_up / total_down payloads normalize cleanly
  const snakeParsed = parseKomariLivePayload({
    online: ['n1'],
    data: {
      n1: {
        ...mockLive.n1,
        network: { up: 100, down: 200, total_up: 5 * GB, total_down: 7 * GB },
      },
    },
  });
  assert.ok(snakeParsed);
  assert.equal(snakeParsed.data.n1.network.totalUp, 5 * GB);
  assert.equal(snakeParsed.data.n1.network.totalDown, 7 * GB);
});

test('extractCountryCode, formatShortOsName, computeRegionSummaries, and region filtering work cleanly', () => {
  assert.equal(extractCountryCode('Frankfurt, DE', 'DE'), 'DE');
  assert.equal(extractCountryCode('🇩🇪 Frankfurt'), 'DE');
  assert.equal(extractCountryCode('🇺🇸 Los Angeles'), 'US');
  assert.equal(extractCountryCode('🇯🇵'), 'JP');
  assert.equal(extractCountryCode('Singapore'), 'SG');
  assert.equal(getCountryDisplayName('DE'), 'Germany');
  assert.equal(getCountryDisplayName('US'), 'United States');

  assert.equal(formatShortOsName('Ubuntu 24.04.1 LTS'), 'Ubuntu 24.04');
  assert.equal(formatShortOsName('Debian GNU/Linux 12 (bookworm)'), 'Debian 12');
  assert.equal(formatShortOsName('AlmaLinux 9.4'), 'AlmaLinux 9.4');

  const servers = mergeNodesWithLive(mockNodes, ['n1', 'n2'], mockLive);
  const regions = computeRegionSummaries(servers);
  assert.equal(regions.length, 3);
  const deRegion = regions.find((r) => r.code === 'DE');
  assert.ok(deRegion);
  assert.equal(deRegion.name, 'Germany');
  assert.equal(deRegion.online, 1);
  assert.equal(deRegion.total, 1);
  assert.equal(deRegion.netUp, 1024 * 1024);

  const filteredByRegion = filterAndSortServers(servers, {
    search: '',
    status: 'all',
    group: 'all',
    regionCode: 'FI',
    sortBy: 'default',
    sortDir: 'asc',
  });
  assert.equal(filteredByRegion.length, 1);
  assert.equal(filteredByRegion[0].node.uuid, 'n2');
});

test('offlineNodesLast puts offline nodes after online nodes across default and metric sorts', () => {
  const mixedNodes = [mockNodes[2], mockNodes[0], mockNodes[1]]; // n3 (offline) first
  const servers = mergeNodesWithLive(mixedNodes, ['n1', 'n2'], mockLive);

  const defaultOfflineLast = filterAndSortServers(servers, {
    search: '',
    status: 'all',
    group: 'all',
    sortBy: 'default',
    sortDir: 'asc',
    offlineNodesLast: true,
  });
  assert.deepEqual(
    defaultOfflineLast.map((s) => s.node.uuid),
    ['n1', 'n2', 'n3']
  );

  const nameAscOfflineLast = filterAndSortServers(servers, {
    search: '',
    status: 'all',
    group: 'all',
    sortBy: 'name',
    sortDir: 'asc',
    offlineNodesLast: true,
  });
  // ci-hel-01 (n2) then prod-fra-01 (n1), then offline edge-sao-01 (n3)
  assert.deepEqual(
    nameAscOfflineLast.map((s) => s.node.uuid),
    ['n2', 'n1', 'n3']
  );
});

test('normalizePingHistoryResponse, buildPingTaskSummaries, selectHomePingTasks, and buildPingChartSeries handle stock Komari payloads', () => {
  const stockPayload = {
    status: 'success',
    data: {
      count: 6,
      tasks: [
        { id: 1, name: 'Cloudflare', type: 'icmp', target: '1.1.1.1' },
        { id: 2, name: 'Tokyo IX', type: 'tcping', target: 'tyo.probe:443' },
        { id: 3, name: 'US East', type: 'icmp', target: 'iad.probe' },
      ],
      records: [
        { task_id: 1, time: '2026-12-18T10:00:00.000Z', value: 12.4, client: 'n1' },
        { task_id: 1, time: '2026-12-18T10:01:00.000Z', value: 14.0, client: 'n1' },
        { task_id: 2, time: '2026-12-18T10:00:00.000Z', value: -1, client: 'n1' },
        { task_id: 2, time: '2026-12-18T10:01:00.000Z', value: 48.2, client: 'n1' },
        { task_id: 3, time: '2026-12-18T10:00:00.000Z', value: 85.0, client: 'n1' },
      ],
    },
  };

  const normalized = normalizePingHistoryResponse(stockPayload);
  assert.equal(normalized.tasks.length, 3);
  assert.equal(normalized.records.length, 5);
  const droppedRec = normalized.records.find((r) => r.task_id === 2 && r.latency_ms < 0);
  assert.ok(droppedRec);
  assert.equal(droppedRec.loss_percent, 100);
  assert.equal(droppedRec.task_name, 'Tokyo IX');

  const summaries = buildPingTaskSummaries(normalized);
  assert.equal(summaries.length, 3);
  assert.equal(summaries[0].latestMs, 14.0);
  assert.equal(summaries[0].avgMs, 13.2);
  assert.equal(summaries[0].lossPercent, 0);
  assert.equal(summaries[1].lossPercent, 50); // 1 drop out of 2
  assert.equal(summaries[1].latestMs, 48.2);

  assert.equal(parseHomePingLineCount('3'), 3);
  assert.equal(parseHomePingLineCount('all'), Number.POSITIVE_INFINITY);
  assert.equal(parseHomePingLineCount('ALL'), Number.POSITIVE_INFINITY);
  assert.equal(parseHomePingLineCount(''), Number.POSITIVE_INFINITY);
  assert.equal(parseHomePingLineCount(undefined), Number.POSITIVE_INFINITY);
  assert.equal(parseHomePingLineCount(0), 0);
  assert.equal(parseHomePingLineCount('0'), 0);
  assert.equal(parseHomePingLineCount(99), 99);
  assert.deepEqual(parseHomePingTaskOrder('[3, "Cloudflare"]'), ['3', 'Cloudflare']);

  const fiveSummaries = [
    ...summaries,
    { ...summaries[0], taskId: 4, name: 'Singapore IX' },
    { ...summaries[0], taskId: 5, name: 'London Core' },
  ];
  assert.equal(
    selectHomePingTasks(fiveSummaries, parseHomePingLineCount('all'), '[]', '').length,
    5
  );
  assert.equal(
    selectHomePingTasks(fiveSummaries, parseHomePingLineCount('4'), '[]', '').length,
    4
  );

  const pinned = selectHomePingTasks(summaries, 2, '[3, 1]', '');
  assert.deepEqual(
    pinned.map((s) => s.taskId),
    [3, 1]
  );

  const fallbackOrder = selectHomePingTasks(summaries, 2, '[]', 'Tokyo IX, US East');
  assert.deepEqual(
    fallbackOrder.map((s) => s.taskId),
    [2, 3]
  );

  assert.deepEqual(selectHomePingTasks(summaries, 0, '[1]', ''), []);

  const { latencyData, lossData } = buildPingChartSeries(normalized, summaries, 1);
  assert.equal(latencyData.length, 2);
  // First bucket had task_2 timeout -> null latency, 100% loss
  assert.equal(latencyData[0].task_2, null);
  assert.equal(lossData[0].task_2, 100);
  assert.equal(latencyData[1].task_2, 48.2);
  assert.equal(formatLatencyMs(null), 'Timeout');
  assert.equal(formatLatencyMs(12.34), '12.3 ms');

  // Jitter & RTT range position helpers
  assert.equal(computeProbeJitterMs([10, 12, 10, 14]), 2.7); // (2 + 2 + 4) / 3 = 2.666 -> 2.7
  assert.equal(computeProbeJitterMs([10, null, 20, 23]), 3.0); // only (20,23) adjacent pair valid
  assert.equal(computeProbeJitterMs([10, null, 20]), null); // no adjacent valid pair
  assert.equal(getLatencyRangePosition(25, 10, 40), 50);
  assert.equal(getLatencyRangePosition(10, 10, 10), 50);
  assert.equal(getLatencyRangePosition(null, 10, 40), null);
});

test('alignStealToTimeline aligns 120s intervals with weighted overlap and leaves gaps null', () => {
  const t0 = Date.parse('2026-12-18T10:00:00.000Z');
  const times = [
    new Date(t0).toISOString(),
    new Date(t0 + 15 * 60_000).toISOString(),
    new Date(t0 + 30 * 60_000).toISOString(),
  ];

  // Provide samples covering bucket 0 and bucket 2, leaving bucket 1 completely missing
  const samples = [
    { from: t0 - 10 * 60_000, time: t0 + 120_000, value: 0.5 },
    { from: t0 + 120_000, time: t0 + 8 * 60_000, value: 1.5 },
    { from: t0 + 25 * 60_000, time: t0 + 35 * 60_000, value: 3.2 },
  ];

  const aligned = alignStealToTimeline(times, samples, 15 * 60_000);
  assert.equal(aligned.length, 3);
  assert.ok(aligned[0] !== null && aligned[0] > 0.5 && aligned[0] < 1.5);
  assert.equal(aligned[1], null); // insufficient coverage -> honest gap, never fake zero
  assert.equal(aligned[2], 3.2);

  assert.equal(parseCpuStealMultiplier('10'), 10);
  assert.equal(parseCpuStealMultiplier('invalid'), 10);
  assert.equal(scaleStealForChart(0.45, 10), 4.5);
  assert.equal(scaleStealForChart(15, 10), 100); // clamped to 100% chart ceiling
  assert.equal(scaleStealForChart(null, 10), null);
});

test('interpolateNullableSeries and interpolateNetSamples interpolate smoothly and preserve null gaps', () => {
  assert.deepEqual(
    interpolateNullableSeries([10, null, 20], [30, null, 40], 0.5),
    [20, null, 30]
  );
  // Mismatched lengths or progress >= 1 snap directly to target
  assert.deepEqual(interpolateNullableSeries([10, 20], [1, 2, 3], 0.5), [1, 2, 3]);
  assert.deepEqual(interpolateNullableSeries([10, 20], [30, 40], 1), [30, 40]);

  assert.deepEqual(
    interpolateNetSamples(
      [
        { up: 10, down: 100 },
        { up: 20, down: 200 },
      ],
      [
        { up: 30, down: 140 },
        { up: 60, down: 240 },
      ],
      0.5
    ),
    [
      { up: 20, down: 120 },
      { up: 40, down: 220 },
    ]
  );
});


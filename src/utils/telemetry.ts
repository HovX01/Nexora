import type {
  FleetExpenseSummary,
  FleetSummaryStats,
  KomariLiveMetrics,
  KomariMeResponse,
  KomariNode,
  ServerOverviewItem,
  ServerSortField,
  ServerStatusFilter,
  SortDirection,
  TelemetryAlert,
} from '../types/komari';

/**
 * Only authenticated Komari administrators (me.logged_in === true) may view
 * aggregate VPS expense summaries. Public/guest visitors cannot see expenses.
 */
export function canViewExpenseSummary(me?: KomariMeResponse | null): boolean {
  return Boolean(me?.logged_in);
}

/**
 * Produces a concise, readable processor name for compact VPS list/card displays
 * while preserving the vendor and model identifier (e.g. "AMD EPYC 9654").
 */
export function formatShortCpuName(cpuName?: string | null): string {
  if (!cpuName) return 'Unknown CPU';
  const cleaned = cpuName
    .replace(/\(R\)|\(TM\)|®|™/gi, '')
    .replace(/\b\d+-Core\b/gi, '')
    .replace(/\bProcessor\b/gi, '')
    .replace(/\bCPU\b/gi, '')
    .replace(/@\s*[\d.]+\s*[GM]Hz/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned || cpuName.trim();
}

const BYTE_UNITS = ['B', 'KB', 'MB', 'GB', 'TB', 'PB'] as const;

const SYMBOL_TO_ISO_CURRENCY: Record<string, string> = {
  $: 'USD',
  '€': 'EUR',
  '£': 'GBP',
  '¥': 'CNY',
  '￥': 'CNY',
  USD: 'USD',
  EUR: 'EUR',
  GBP: 'GBP',
  JPY: 'JPY',
  CNY: 'CNY',
  CAD: 'CAD',
  AUD: 'AUD',
  SGD: 'SGD',
};

export function normalizeCurrencyCode(raw?: string): string {
  if (!raw) return 'USD';
  const trimmed = raw.trim();
  return SYMBOL_TO_ISO_CURRENCY[trimmed] ?? SYMBOL_TO_ISO_CURRENCY[trimmed.toUpperCase()] ?? 'USD';
}

/**
 * Parses Komari node tags cleanly from semicolon/comma-separated strings or arrays,
 * stripping internal Komari tag directives like <TRD:1> or color metadata.
 */
export function parseNodeTags(raw: string | string[] | undefined | null): string[] {
  if (!raw) return [];
  const items = Array.isArray(raw) ? raw : raw.split(/[;,]/);
  const seen = new Set<string>();
  const result: string[] = [];

  for (const part of items) {
    const cleaned = part
      .replace(/<[^>]+>/g, '')
      .trim();
    if (!cleaned) continue;
    const key = cleaned.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      result.push(cleaned);
    }
  }
  return result;
}

export function formatBillingCycleShort(billingCycle?: number): string {
  if (billingCycle === undefined || billingCycle === null) return '/mo';
  if (billingCycle < 0) return 'one-time';
  if (billingCycle >= 360) return '/yr';
  if (billingCycle >= 175 && billingCycle <= 190) return '/6mo';
  if (billingCycle >= 85 && billingCycle <= 95) return '/qtr';
  if (billingCycle >= 28 && billingCycle <= 31) return '/mo';
  return `/${billingCycle}d`;
}

export function formatBillingCycleLabel(billingCycle?: number): string {
  if (billingCycle === undefined || billingCycle === null) return 'Monthly (30d)';
  if (billingCycle < 0) return 'One-time / Lifetime';
  if (billingCycle >= 360) return `Yearly (${billingCycle} days)`;
  if (billingCycle >= 175 && billingCycle <= 190) return `Semi-annual (${billingCycle} days)`;
  if (billingCycle >= 85 && billingCycle <= 95) return `Quarterly (${billingCycle} days)`;
  if (billingCycle >= 28 && billingCycle <= 31) return `Monthly (${billingCycle} days)`;
  return `Every ${billingCycle} days`;
}

export function computeMonthlyNormalizedPrice(
  price?: number,
  billingCycle?: number
): number {
  if (typeof price !== 'number' || !Number.isFinite(price) || price <= 0) {
    return 0;
  }
  if (billingCycle === undefined || billingCycle === null || billingCycle === 0) {
    return price;
  }
  if (billingCycle < 0) {
    // One-time / lifetime node does not contribute to recurring monthly cost
    return 0;
  }
  if (billingCycle >= 360) return price / 12;
  if (billingCycle >= 175 && billingCycle <= 190) return price / 6;
  if (billingCycle >= 85 && billingCycle <= 95) return price / 3;
  if (billingCycle >= 28 && billingCycle <= 31) return price;
  return (price / billingCycle) * 30;
}

export function formatNodePriceDisplay(
  price?: number,
  currency?: string,
  billingCycle?: number
): { main: string; cycle: string; isFree: boolean } {
  if (price === undefined || price === null) {
    return { main: '—', cycle: '', isFree: false };
  }
  if (price <= 0) {
    return { main: 'Free', cycle: billingCycle && billingCycle < 0 ? 'lifetime' : '', isFree: true };
  }
  const iso = normalizeCurrencyCode(currency);
  return {
    main: formatCurrencyValue(price, iso),
    cycle: formatBillingCycleShort(billingCycle),
    isFree: false,
  };
}

export function formatExpirationInfo(
  expiredAt?: string | null,
  autoRenewal?: boolean,
  nowMs = Date.now()
): { text: string; tone: 'normal' | 'warning' | 'danger' } {
  if (!expiredAt) {
    return { text: 'No expiry', tone: 'normal' };
  }
  const ts = Date.parse(expiredAt);
  if (Number.isNaN(ts)) {
    return { text: 'No expiry', tone: 'normal' };
  }
  const daysLeft = Math.ceil((ts - nowMs) / (86400 * 1000));
  if (daysLeft < 0) {
    return { text: `Expired ${Math.abs(daysLeft)}d ago`, tone: 'danger' };
  }
  if (daysLeft === 0) {
    return { text: 'Expires today', tone: 'danger' };
  }
  if (daysLeft <= 7) {
    return {
      text: autoRenewal ? `Renews in ${daysLeft}d` : `${daysLeft}d left`,
      tone: autoRenewal ? 'normal' : 'warning',
    };
  }
  return {
    text: autoRenewal ? `Auto · ${daysLeft}d` : `${daysLeft}d left`,
    tone: 'normal',
  };
}

export function computeFleetExpenseSummary(
  servers: ServerOverviewItem[]
): FleetExpenseSummary {
  let monthlyTotal = 0;
  let pricedNodesCount = 0;
  let freeNodesCount = 0;
  let primaryCurrency = 'USD';

  for (const s of servers) {
    const price = s.node.price;
    if (typeof price === 'number' && price > 0) {
      pricedNodesCount += 1;
      if (pricedNodesCount === 1 && s.node.currency) {
        primaryCurrency = normalizeCurrencyCode(s.node.currency);
      }
      monthlyTotal += s.monthlyNormalizedPrice;
    } else if (price !== undefined && price <= 0) {
      freeNodesCount += 1;
    }
  }

  const roundedMonthly = Math.round(monthlyTotal * 100) / 100;
  const roundedYearly = Math.round(monthlyTotal * 12 * 100) / 100;

  return {
    monthlyTotal: roundedMonthly,
    yearlyTotal: roundedYearly,
    currency: primaryCurrency,
    pricedNodesCount,
    freeNodesCount,
  };
}

export function formatBytes(bytes: number, decimals = 1): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const k = 1024;
  const dm = Math.max(0, decimals);
  const i = Math.min(
    Math.floor(Math.log(bytes) / Math.log(k)),
    BYTE_UNITS.length - 1
  );
  const value = bytes / Math.pow(k, i);
  return `${value.toFixed(i === 0 ? 0 : dm)} ${BYTE_UNITS[i]}`;
}

export function formatSpeed(bytesPerSec: number): string {
  if (!Number.isFinite(bytesPerSec) || bytesPerSec <= 0) return '0 B/s';
  return `${formatBytes(bytesPerSec, 1)}/s`;
}

export function formatPercent(value: number, decimals = 1): string {
  if (!Number.isFinite(value)) return '0.0%';
  const clamped = Math.max(0, Math.min(100, value));
  return `${clamped.toFixed(decimals)}%`;
}

export function formatUptime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return 'Offline';
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${Math.max(1, minutes)}m`;
}

export function formatRelativeHeartbeat(isoTimestamp: string, nowMs = Date.now()): string {
  if (!isoTimestamp) return 'Unknown';
  const ts = Date.parse(isoTimestamp);
  if (Number.isNaN(ts)) return 'Unknown';
  const diffSec = Math.max(0, Math.floor((nowMs - ts) / 1000));
  if (diffSec < 10) return 'Just now';
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  return `${diffDays}d ago`;
}

export function formatCurrencyValue(amount: number, currency = 'USD'): string {
  const safeAmount = Number.isFinite(amount) && amount >= 0 ? amount : 0;
  const iso = normalizeCurrencyCode(currency);
  const zeroDecimalCurrencies = iso === 'JPY';
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: iso,
      minimumFractionDigits: zeroDecimalCurrencies ? 0 : 2,
      maximumFractionDigits: zeroDecimalCurrencies ? 0 : 2,
    }).format(safeAmount);
  } catch {
    return `${iso} ${safeAmount.toFixed(2)}`;
  }
}

export function safePercent(used: number, total: number): number {
  if (!Number.isFinite(used) || !Number.isFinite(total) || total <= 0) return 0;
  return Math.max(0, Math.min(100, (used / total) * 100));
}

export function getResourceSeverity(
  percent: number
): 'normal' | 'warning' | 'danger' {
  if (percent >= 85) return 'danger';
  if (percent >= 70) return 'warning';
  return 'normal';
}

export function mergeNodesWithLive(
  nodes: KomariNode[],
  onlineIds: string[],
  liveMap: Record<string, KomariLiveMetrics>
): ServerOverviewItem[] {
  const onlineSet = new Set(onlineIds);

  return nodes.map((node) => {
    const live = liveMap[node.uuid] ?? null;
    const online = onlineSet.has(node.uuid);
    const memTotal = live?.ram.total || node.mem_total;
    const diskTotal = live?.disk.total || node.disk_total;
    const swapTotal = live?.swap.total || node.swap_total;

    const cpuPercent = online && live ? Math.max(0, Math.min(100, live.cpu.usage)) : 0;
    const memPercent = online && live ? safePercent(live.ram.used, memTotal) : 0;
    const diskPercent = live ? safePercent(live.disk.used, diskTotal) : 0;
    const swapPercent = online && live ? safePercent(live.swap.used, swapTotal) : 0;

    return {
      node,
      parsedTags: parseNodeTags(node.tags),
      monthlyNormalizedPrice: computeMonthlyNormalizedPrice(node.price, node.billing_cycle),
      online,
      live,
      cpuPercent,
      memPercent,
      diskPercent,
      swapPercent,
      load1: online && live ? live.load.load1 : 0,
      netUp: online && live ? live.network.up : 0,
      netDown: online && live ? live.network.down : 0,
      totalUp: live ? live.network.totalUp : 0,
      totalDown: live ? live.network.totalDown : 0,
      uptime: online && live ? live.uptime : 0,
      lastHeartbeat: live?.updated_at ?? node.updated_at,
    };
  });
}

export function computeFleetStats(servers: ServerOverviewItem[]): FleetSummaryStats {
  const totalServers = servers.length;
  const onlineList = servers.filter((s) => s.online);
  const onlineServers = onlineList.length;
  const offlineServers = totalServers - onlineServers;

  const avgCpuPercent =
    onlineServers > 0
      ? onlineList.reduce((acc, s) => acc + s.cpuPercent, 0) / onlineServers
      : 0;

  let totalMemUsed = 0;
  let totalMemCapacity = 0;
  let totalDiskUsed = 0;
  let totalDiskCapacity = 0;
  let totalNetUpSpeed = 0;
  let totalNetDownSpeed = 0;
  let totalTransferredUp = 0;
  let totalTransferredDown = 0;
  let totalLoad1 = 0;
  let totalCores = 0;

  for (const item of servers) {
    totalMemCapacity += item.live?.ram.total || item.node.mem_total;
    totalDiskCapacity += item.live?.disk.total || item.node.disk_total;
    totalCores += item.node.cpu_cores;
    totalTransferredUp += item.totalUp;
    totalTransferredDown += item.totalDown;
    if (item.live) {
      totalDiskUsed += item.live.disk.used;
    }
    if (item.online && item.live) {
      totalMemUsed += item.live.ram.used;
      totalNetUpSpeed += item.netUp;
      totalNetDownSpeed += item.netDown;
      totalLoad1 += item.load1;
    }
  }

  return {
    totalServers,
    onlineServers,
    offlineServers,
    avgCpuPercent,
    totalMemUsed,
    totalMemCapacity,
    memPercent: safePercent(totalMemUsed, totalMemCapacity),
    totalDiskUsed,
    totalDiskCapacity,
    diskPercent: safePercent(totalDiskUsed, totalDiskCapacity),
    totalNetUpSpeed,
    totalNetDownSpeed,
    totalTransferredUp,
    totalTransferredDown,
    avgLoad1: onlineServers > 0 ? totalLoad1 / onlineServers : 0,
    totalCores,
  };
}

export interface ServerFilterOptions {
  search: string;
  status: ServerStatusFilter;
  group: string;
  tag?: string;
  sortBy: ServerSortField;
  sortDir: SortDirection;
}

export function filterAndSortServers(
  servers: ServerOverviewItem[],
  options: ServerFilterOptions
): ServerOverviewItem[] {
  const query = options.search.trim().toLowerCase();

  const filtered = servers.filter((item) => {
    if (options.status === 'online' && !item.online) return false;
    if (options.status === 'offline' && item.online) return false;
    if (options.group && options.group !== 'all' && item.node.group !== options.group) {
      return false;
    }
    if (
      options.tag &&
      options.tag !== 'all' &&
      !item.parsedTags.some((t) => t.toLowerCase() === options.tag!.toLowerCase())
    ) {
      return false;
    }
    if (query) {
      const priceInfo = formatNodePriceDisplay(
        item.node.price,
        item.node.currency,
        item.node.billing_cycle
      );
      const haystack = [
        item.node.name,
        item.node.hostname ?? '',
        item.node.cpu_name,
        item.node.os,
        item.node.region,
        item.node.group,
        item.node.ipv4 ?? '',
        priceInfo.main,
        ...item.parsedTags,
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(query)) return false;
    }
    return true;
  });

  if (options.sortBy === 'default') {
    return [...filtered];
  }

  const multiplier = options.sortDir === 'asc' ? 1 : -1;

  return [...filtered].sort((a, b) => {
    let diff = 0;
    switch (options.sortBy) {
      case 'name':
        diff = a.node.name.localeCompare(b.node.name);
        break;
      case 'cpu':
        diff = a.cpuPercent - b.cpuPercent;
        break;
      case 'memory':
        diff = a.memPercent - b.memPercent;
        break;
      case 'disk':
        diff = a.diskPercent - b.diskPercent;
        break;
      case 'network':
        diff = a.netUp + a.netDown - (b.netUp + b.netDown);
        break;
      case 'load':
        diff = a.load1 - b.load1;
        break;
      case 'uptime':
        diff = a.uptime - b.uptime;
        break;
      case 'price':
        diff = a.monthlyNormalizedPrice - b.monthlyNormalizedPrice;
        break;
      default:
        diff = 0;
    }
    if (diff !== 0) return diff * multiplier;
    return a.node.name.localeCompare(b.node.name);
  });
}

export function extractUniqueGroups(servers: ServerOverviewItem[]): string[] {
  const set = new Set<string>();
  for (const s of servers) {
    if (s.node.group) set.add(s.node.group);
  }
  return Array.from(set).sort((a, b) => a.localeCompare(b));
}

export function extractUniqueTags(servers: ServerOverviewItem[]): string[] {
  const set = new Set<string>();
  for (const s of servers) {
    for (const tag of s.parsedTags) {
      set.add(tag);
    }
  }
  return Array.from(set).sort((a, b) => a.localeCompare(b));
}

export function deriveTelemetryAlerts(
  servers: ServerOverviewItem[],
  acknowledgedIds: Set<string> = new Set()
): TelemetryAlert[] {
  const alerts: TelemetryAlert[] = [];

  for (const s of servers) {
    if (!s.online) {
      const id = `offline-${s.node.uuid}`;
      alerts.push({
        id,
        nodeUuid: s.node.uuid,
        nodeName: s.node.name,
        severity: 'critical',
        category: 'availability',
        title: 'Node unreachable',
        detail: `${s.node.name} (${s.node.region}) missed heartbeat checks.`,
        metricValue: 'Offline',
        timestamp: s.lastHeartbeat,
        acknowledged: acknowledgedIds.has(id),
      });
      continue;
    }

    if (s.cpuPercent >= 85) {
      const id = `cpu-${s.node.uuid}`;
      alerts.push({
        id,
        nodeUuid: s.node.uuid,
        nodeName: s.node.name,
        severity: 'critical',
        category: 'cpu',
        title: 'High CPU saturation',
        detail: `Sustained processor utilization exceeded 85% across ${s.node.cpu_cores} vCPUs.`,
        metricValue: formatPercent(s.cpuPercent),
        timestamp: s.lastHeartbeat,
        acknowledged: acknowledgedIds.has(id),
      });
    } else if (s.cpuPercent >= 75) {
      const id = `cpu-warn-${s.node.uuid}`;
      alerts.push({
        id,
        nodeUuid: s.node.uuid,
        nodeName: s.node.name,
        severity: 'warning',
        category: 'cpu',
        title: 'Elevated CPU usage',
        detail: `Processor demand is trending above 75% on ${s.node.hostname ?? s.node.name}.`,
        metricValue: formatPercent(s.cpuPercent),
        timestamp: s.lastHeartbeat,
        acknowledged: acknowledgedIds.has(id),
      });
    }

    if (s.memPercent >= 85) {
      const id = `mem-${s.node.uuid}`;
      alerts.push({
        id,
        nodeUuid: s.node.uuid,
        nodeName: s.node.name,
        severity: 'critical',
        category: 'memory',
        title: 'Memory pressure critical',
        detail: `Available RAM is below 15% (${formatBytes(s.live?.ram.used ?? 0)} / ${formatBytes(s.node.mem_total)}).`,
        metricValue: formatPercent(s.memPercent),
        timestamp: s.lastHeartbeat,
        acknowledged: acknowledgedIds.has(id),
      });
    } else if (s.memPercent >= 75) {
      const id = `mem-warn-${s.node.uuid}`;
      alerts.push({
        id,
        nodeUuid: s.node.uuid,
        nodeName: s.node.name,
        severity: 'warning',
        category: 'memory',
        title: 'High memory allocation',
        detail: `RAM utilization above 75% on ${s.node.name}.`,
        metricValue: formatPercent(s.memPercent),
        timestamp: s.lastHeartbeat,
        acknowledged: acknowledgedIds.has(id),
      });
    }

    if (s.diskPercent >= 80) {
      const id = `disk-${s.node.uuid}`;
      alerts.push({
        id,
        nodeUuid: s.node.uuid,
        nodeName: s.node.name,
        severity: s.diskPercent >= 90 ? 'critical' : 'warning',
        category: 'disk',
        title: s.diskPercent >= 90 ? 'Disk capacity critical' : 'Disk capacity warning',
        detail: `Root storage volume reached ${formatPercent(s.diskPercent)} utilization.`,
        metricValue: formatPercent(s.diskPercent),
        timestamp: s.lastHeartbeat,
        acknowledged: acknowledgedIds.has(id),
      });
    }
  }

  const severityRank: Record<TelemetryAlert['severity'], number> = {
    critical: 0,
    warning: 1,
    info: 2,
  };

  return alerts.sort((a, b) => severityRank[a.severity] - severityRank[b.severity]);
}

export function formatChartTimestamp(isoTime: string, hours: number): string {
  const d = new Date(isoTime);
  if (Number.isNaN(d.getTime())) return '';
  if (hours <= 24) {
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
  }
  return d.toLocaleDateString([], { month: 'short', day: 'numeric' });
}

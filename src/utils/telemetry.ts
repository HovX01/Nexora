import type {
  FleetExpenseSummary,
  FleetSummaryStats,
  KomariLiveMetrics,
  KomariMeResponse,
  KomariNode,
  KomariPingTaskMeta,
  LoadHistoryRecord,
  NodeNetSample,
  NodeTrafficUsage,
  PingHistoryResponse,
  PingRecord,
  PingTaskSummary,
  RegionSummary,
  ServerOverviewItem,
  ServerSortField,
  ServerStatusFilter,
  SortDirection,
  StealSample,
  TelemetryAlert,
  TrafficLimitType,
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

const COUNTRY_NAME_TO_CODE: Record<string, string> = {
  germany: 'DE',
  'united states': 'US',
  usa: 'US',
  singapore: 'SG',
  japan: 'JP',
  'united kingdom': 'GB',
  uk: 'GB',
  netherlands: 'NL',
  france: 'FR',
  canada: 'CA',
  australia: 'AU',
  'hong kong': 'HK',
  'south korea': 'KR',
  korea: 'KR',
  taiwan: 'TW',
  finland: 'FI',
  austria: 'AT',
  switzerland: 'CH',
  sweden: 'SE',
  poland: 'PL',
  brazil: 'BR',
  india: 'IN',
  russia: 'RU',
  china: 'CN',
  ireland: 'IE',
  italy: 'IT',
  spain: 'ES',
  norway: 'NO',
  vietnam: 'VN',
  thailand: 'TH',
  malaysia: 'MY',
  indonesia: 'ID',
  turkey: 'TR',
  luxembourg: 'LU',
};

const CODE_TO_COUNTRY_NAME: Record<string, string> = {
  DE: 'Germany',
  US: 'United States',
  SG: 'Singapore',
  JP: 'Japan',
  GB: 'United Kingdom',
  NL: 'Netherlands',
  FR: 'France',
  CA: 'Canada',
  AU: 'Australia',
  HK: 'Hong Kong',
  KR: 'South Korea',
  TW: 'Taiwan',
  FI: 'Finland',
  AT: 'Austria',
  CH: 'Switzerland',
  SE: 'Sweden',
  PL: 'Poland',
  BR: 'Brazil',
  IN: 'India',
  RU: 'Russia',
  CN: 'China',
  IE: 'Ireland',
  IT: 'Italy',
  ES: 'Spain',
  NO: 'Norway',
  VN: 'Vietnam',
  TH: 'Thailand',
  MY: 'Malaysia',
  ID: 'Indonesia',
  TR: 'Turkey',
  LU: 'Luxembourg',
};

/**
 * Extracts a 2-letter uppercase ISO country code from Komari `country_code` or `region`
 * (including Unicode regional-indicator flag emojis like 🇩🇪, 🇺🇸, 🇯🇵, or "Frankfurt, DE").
 */
export function extractCountryCode(region?: string | null, countryCode?: string | null): string {
  const explicit = (countryCode ?? '').trim().toUpperCase();
  if (/^[A-Z]{2}$/.test(explicit)) {
    return explicit;
  }

  const raw = (region ?? '').trim();
  if (!raw) return 'GL';

  // Detect Unicode regional indicator flag emoji pairs (U+1F1E6..U+1F1FF)
  const chars = Array.from(raw);
  for (let i = 0; i < chars.length - 1; i++) {
    const a = chars[i].codePointAt(0) ?? 0;
    const b = chars[i + 1].codePointAt(0) ?? 0;
    if (a >= 0x1f1e6 && a <= 0x1f1ff && b >= 0x1f1e6 && b <= 0x1f1ff) {
      return (
        String.fromCharCode(65 + (a - 0x1f1e6)) + String.fromCharCode(65 + (b - 0x1f1e6))
      );
    }
  }

  // Exact 2-letter code or trailing ", DE" / " DE"
  if (/^[A-Za-z]{2}$/.test(raw)) {
    return raw.toUpperCase();
  }
  const suffixMatch = raw.match(/(?:^|[,\s/(-])([A-Z]{2})(?:\)|\s|$)/);
  if (suffixMatch) {
    return suffixMatch[1];
  }

  // Match known country names
  const lower = raw.toLowerCase();
  for (const [name, code] of Object.entries(COUNTRY_NAME_TO_CODE)) {
    if (lower.includes(name)) return code;
  }

  return 'GL';
}

export function getCountryDisplayName(code: string, fallbackRegion?: string): string {
  const upper = code.trim().toUpperCase();
  if (upper === 'GL') return fallbackRegion?.trim() || 'Global';
  if (CODE_TO_COUNTRY_NAME[upper]) return CODE_TO_COUNTRY_NAME[upper];
  try {
    const dn = new Intl.DisplayNames(['en'], { type: 'region' });
    const resolved = dn.of(upper);
    if (resolved && resolved !== upper) return resolved;
  } catch {
    // Fallback below
  }
  return fallbackRegion?.trim() || upper;
}

/**
 * Concise operating system label for compact VPS cards (e.g. "Ubuntu 24.04", "Debian 12").
 */
export function formatShortOsName(os?: string | null): string {
  if (!os) return 'Linux';
  const cleaned = os
    .replace(/\bGNU\/Linux\b/gi, '')
    .replace(/\bLTS\b/gi, '')
    .replace(/\((?:[^)]+)\)/g, '')
    .trim();
  const match = cleaned.match(/^([A-Za-z]+(?:\s+Linux)?)(?:\s+(\d+(?:\.\d+)?))?/i);
  if (match) {
    const distro = match[1].replace(/\s+Linux$/i, '').trim();
    const ver = match[2] ? ` ${match[2]}` : '';
    return `${distro}${ver}`;
  }
  return cleaned.split(/\s+/).slice(0, 2).join(' ') || 'Linux';
}

/**
 * Aggregates servers by country/region for the Regional Overview bar & interactive map.
 */
export function computeRegionSummaries(servers: ServerOverviewItem[]): RegionSummary[] {
  const map = new Map<string, RegionSummary>();

  for (const s of servers) {
    const code = extractCountryCode(s.node.region, s.node.country_code);
    const existing = map.get(code);
    if (existing) {
      existing.total += 1;
      if (s.online) {
        existing.online += 1;
        existing.netUp += s.netUp;
        existing.netDown += s.netDown;
      }
    } else {
      map.set(code, {
        code,
        name: getCountryDisplayName(code, s.node.region),
        total: 1,
        online: s.online ? 1 : 0,
        netUp: s.online ? s.netUp : 0,
        netDown: s.online ? s.netDown : 0,
      });
    }
  }

  return Array.from(map.values()).sort(
    (a, b) => b.total - a.total || b.online - a.online || a.name.localeCompare(b.name)
  );
}

const BYTE_UNITS = ['B', 'KB', 'MB', 'GB', 'TB', 'PB'] as const;

const SYMBOL_TO_ISO_CURRENCY: Record<string, string> = {
  $: 'USD',
  US$: 'USD',
  USD: 'USD',
  '€': 'EUR',
  EUR: 'EUR',
  '£': 'GBP',
  GBP: 'GBP',
  '¥': 'CNY',
  '￥': 'CNY',
  RMB: 'CNY',
  CNY: 'CNY',
  JPY: 'JPY',
  HK$: 'HKD',
  HKD: 'HKD',
  NT$: 'TWD',
  TWD: 'TWD',
  C$: 'CAD',
  CAD: 'CAD',
  A$: 'AUD',
  AUD: 'AUD',
  S$: 'SGD',
  SGD: 'SGD',
  '₹': 'INR',
  INR: 'INR',
  '₽': 'RUB',
  RUB: 'RUB',
  '₩': 'KRW',
  KRW: 'KRW',
  CHF: 'CHF',
  PLN: 'PLN',
  'zł': 'PLN',
  R$: 'BRL',
  BRL: 'BRL',
  '₺': 'TRY',
  TRY: 'TRY',
  Rp: 'IDR',
  IDR: 'IDR',
  '฿': 'THB',
  THB: 'THB',
  '₫': 'VND',
  VND: 'VND',
  RM: 'MYR',
  MYR: 'MYR',
};

export function normalizeCurrencyCode(raw?: string): string {
  if (!raw) return 'USD';
  const trimmed = raw.trim();
  if (!trimmed) return 'USD';
  return (
    SYMBOL_TO_ISO_CURRENCY[trimmed] ??
    SYMBOL_TO_ISO_CURRENCY[trimmed.toUpperCase()] ??
    (/^[A-Z]{3}$/.test(trimmed.toUpperCase()) ? trimmed.toUpperCase() : 'USD')
  );
}

/**
 * Reference exchange rates to USD (1 unit of currency -> USD) used for computing
 * the unified `$` fleet total while preserving exact native amounts per currency.
 */
export const USD_EXCHANGE_RATES: Record<string, number> = {
  USD: 1,
  EUR: 1.08,
  GBP: 1.27,
  CNY: 0.138,
  JPY: 0.0066,
  HKD: 0.128,
  TWD: 0.031,
  CAD: 0.72,
  AUD: 0.65,
  SGD: 0.75,
  INR: 0.0118,
  RUB: 0.01,
  KRW: 0.00072,
  CHF: 1.13,
  PLN: 0.25,
  BRL: 0.17,
  TRY: 0.029,
  IDR: 0.000063,
  THB: 0.029,
  VND: 0.000039,
  MYR: 0.225,
};

export function convertToUsd(amount: number, currency?: string): number {
  if (!Number.isFinite(amount) || amount <= 0) return 0;
  const iso = normalizeCurrencyCode(currency);
  const rate = USD_EXCHANGE_RATES[iso] ?? 1;
  return amount * rate;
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

/**
 * Resolves how many billing periods occur in 1 year for a Komari `billing_cycle` (in days).
 * Returns `null` for one-time / lifetime plans (`billingCycle < 0`).
 */
export function resolveBillingPeriodsPerYear(billingCycle?: number): number | null {
  if (billingCycle === undefined || billingCycle === null || billingCycle === 0) {
    return 12; // Default to monthly when unspecified
  }
  const days = Number(billingCycle);
  if (!Number.isFinite(days)) return 12;
  if (days < 0) return null; // One-time / lifetime
  if (days >= 27 && days <= 31) return 12; // Monthly
  if (days >= 85 && days <= 95) return 4; // Quarterly (3 months)
  if (days >= 175 && days <= 190) return 2; // Semi-annual (6 months)
  if (days >= 360 && days <= 370) return 1; // Yearly (12 months)
  if (days >= 720 && days <= 740) return 0.5; // Biennial (2 years)
  if (days >= 1080 && days <= 1110) return 1 / 3; // Triennial (3 years)
  if (days >= 1440 && days <= 1480) return 0.25; // 4 years
  if (days >= 1800 && days <= 1850) return 0.2; // 5 years
  return 365 / days; // Exact annualized rate for custom day intervals
}

export function formatBillingCycleShort(billingCycle?: number): string {
  if (billingCycle === undefined || billingCycle === null || billingCycle === 0) return '/mo';
  const days = Number(billingCycle);
  if (!Number.isFinite(days)) return '/mo';
  if (days < 0) return 'one-time';
  if (days >= 1800 && days <= 1850) return '/5yr';
  if (days >= 1440 && days <= 1480) return '/4yr';
  if (days >= 1080 && days <= 1110) return '/3yr';
  if (days >= 720 && days <= 740) return '/2yr';
  if (days >= 360 && days <= 370) return '/yr';
  if (days >= 175 && days <= 190) return '/6mo';
  if (days >= 85 && days <= 95) return '/qtr';
  if (days >= 27 && days <= 31) return '/mo';
  return `/${days}d`;
}

export function formatBillingCycleLabel(billingCycle?: number): string {
  if (billingCycle === undefined || billingCycle === null || billingCycle === 0) {
    return 'Monthly (30d)';
  }
  const days = Number(billingCycle);
  if (!Number.isFinite(days)) return 'Monthly (30d)';
  if (days < 0) return 'One-time / Lifetime';
  if (days >= 1800 && days <= 1850) return `5-Year (${days} days)`;
  if (days >= 1440 && days <= 1480) return `4-Year (${days} days)`;
  if (days >= 1080 && days <= 1110) return `3-Year (${days} days)`;
  if (days >= 720 && days <= 740) return `2-Year (${days} days)`;
  if (days >= 360 && days <= 370) return `Yearly (${days} days)`;
  if (days >= 175 && days <= 190) return `Semi-annual (${days} days)`;
  if (days >= 85 && days <= 95) return `Quarterly (${days} days)`;
  if (days >= 27 && days <= 31) return `Monthly (${days} days)`;
  return `Every ${days} days`;
}

export function computeYearlyNormalizedPrice(
  price?: number,
  billingCycle?: number
): number {
  const numPrice = Number(price);
  if (!Number.isFinite(numPrice) || numPrice <= 0) {
    return 0;
  }
  const periodsPerYear = resolveBillingPeriodsPerYear(billingCycle);
  if (periodsPerYear === null) {
    // One-time / lifetime node does not contribute to recurring annual cost
    return 0;
  }
  return numPrice * periodsPerYear;
}

export function computeMonthlyNormalizedPrice(
  price?: number,
  billingCycle?: number
): number {
  const yearly = computeYearlyNormalizedPrice(price, billingCycle);
  return yearly > 0 ? yearly / 12 : 0;
}

export function formatNodePriceDisplay(
  price?: number,
  currency?: string,
  billingCycle?: number
): { main: string; cycle: string; isFree: boolean } {
  if (price === undefined || price === null) {
    return { main: '—', cycle: '', isFree: false };
  }
  const numPrice = Number(price);
  if (!Number.isFinite(numPrice)) {
    return { main: '—', cycle: '', isFree: false };
  }
  if (numPrice <= 0) {
    return {
      main: 'Free',
      cycle: billingCycle !== undefined && billingCycle < 0 ? 'lifetime' : '',
      isFree: true,
    };
  }
  const iso = normalizeCurrencyCode(currency);
  return {
    main: formatCurrencyValue(numPrice, iso),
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
  let pricedNodesCount = 0;
  let freeNodesCount = 0;

  const currencyMap = new Map<
    string,
    { monthlyRaw: number; yearlyRaw: number; oneTimeRaw: number; nodeCount: number }
  >();

  for (const s of servers) {
    const rawPrice = s.node.price;
    if (rawPrice === undefined || rawPrice === null) continue;
    const price = Number(rawPrice);
    if (!Number.isFinite(price)) continue;

    if (price > 0) {
      pricedNodesCount += 1;
      const iso = normalizeCurrencyCode(s.node.currency);
      const entry = currencyMap.get(iso) ?? {
        monthlyRaw: 0,
        yearlyRaw: 0,
        oneTimeRaw: 0,
        nodeCount: 0,
      };
      entry.nodeCount += 1;

      const yearly = computeYearlyNormalizedPrice(price, s.node.billing_cycle);
      if (s.node.billing_cycle !== undefined && s.node.billing_cycle < 0) {
        entry.oneTimeRaw += price;
      } else {
        entry.yearlyRaw += yearly;
        entry.monthlyRaw += yearly / 12;
      }
      currencyMap.set(iso, entry);
    } else {
      freeNodesCount += 1;
    }
  }

  let totalYearlyUsdRaw = 0;

  const byCurrency = Array.from(currencyMap.entries())
    .map(([currency, v]) => {
      totalYearlyUsdRaw += convertToUsd(v.yearlyRaw, currency);
      return {
        currency,
        monthlyTotal: Math.round(v.monthlyRaw * 100) / 100,
        yearlyTotal: Math.round(v.yearlyRaw * 100) / 100,
        oneTimeTotal: Math.round(v.oneTimeRaw * 100) / 100,
        nodeCount: v.nodeCount,
      };
    })
    .sort((a, b) => {
      if (a.currency === 'USD' && b.currency !== 'USD') return -1;
      if (b.currency === 'USD' && a.currency !== 'USD') return 1;
      return (
        convertToUsd(b.yearlyTotal, b.currency) - convertToUsd(a.yearlyTotal, a.currency) ||
        b.nodeCount - a.nodeCount
      );
    });

  const hasCurrencyConversion = byCurrency.some((c) => c.currency !== 'USD');
  const yearlyTotalUsd = Math.round(totalYearlyUsdRaw * 100) / 100;
  const monthlyTotalUsd = Math.round((totalYearlyUsdRaw / 12) * 100) / 100;

  return {
    monthlyTotal: monthlyTotalUsd,
    yearlyTotal: yearlyTotalUsd,
    currency: 'USD',
    hasCurrencyConversion,
    byCurrency,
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

export function normalizeTrafficLimitType(raw?: string): TrafficLimitType {
  const val = (raw ?? 'sum').trim().toLowerCase();
  if (val === 'up' || val === 'down' || val === 'max' || val === 'min' || val === 'sum') {
    return val;
  }
  return 'sum';
}

export function formatTrafficLimitTypeLabel(type: TrafficLimitType): string {
  switch (type) {
    case 'up':
      return 'Upload only';
    case 'down':
      return 'Download only';
    case 'max':
      return 'Max(Up, Down)';
    case 'min':
      return 'Min(Up, Down)';
    case 'sum':
    default:
      return 'Up + Down';
  }
}

/**
 * Computes per-VPS cumulative bandwidth usage and quota progress following
 * stock Komari's `traffic_limit` (bytes) and `traffic_limit_type` rules.
 */
export function computeNodeTrafficUsage(
  totalUp: number,
  totalDown: number,
  trafficLimit?: number,
  trafficLimitType?: string
): NodeTrafficUsage {
  const safeUp = Number.isFinite(totalUp) && totalUp > 0 ? totalUp : 0;
  const safeDown = Number.isFinite(totalDown) && totalDown > 0 ? totalDown : 0;
  const combinedTotal = safeUp + safeDown;
  const limitType = normalizeTrafficLimitType(trafficLimitType);

  let usedBytes = combinedTotal;
  if (limitType === 'up') usedBytes = safeUp;
  else if (limitType === 'down') usedBytes = safeDown;
  else if (limitType === 'max') usedBytes = Math.max(safeUp, safeDown);
  else if (limitType === 'min') usedBytes = Math.min(safeUp, safeDown);

  const rawLimit = Number(trafficLimit);
  const limitBytes = Number.isFinite(rawLimit) && rawLimit > 0 ? rawLimit : 0;
  const hasLimit = limitBytes > 0;
  const percent = hasLimit
    ? Math.max(0, Math.min(100, (usedBytes / limitBytes) * 100))
    : null;

  return {
    usedBytes,
    limitBytes,
    hasLimit,
    percent,
    limitType,
    totalUp: safeUp,
    totalDown: safeDown,
    combinedTotal,
  };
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
    const totalUp = live ? live.network.totalUp : 0;
    const totalDown = live ? live.network.totalDown : 0;
    const traffic = computeNodeTrafficUsage(
      totalUp,
      totalDown,
      node.traffic_limit,
      node.traffic_limit_type
    );

    return {
      node,
      parsedTags: parseNodeTags(node.tags),
      monthlyNormalizedPrice: convertToUsd(
        computeMonthlyNormalizedPrice(node.price, node.billing_cycle),
        node.currency
      ),
      online,
      live,
      cpuPercent,
      memPercent,
      diskPercent,
      swapPercent,
      load1: online && live ? live.load.load1 : 0,
      netUp: online && live ? live.network.up : 0,
      netDown: online && live ? live.network.down : 0,
      totalUp,
      totalDown,
      traffic,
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
  regionCode?: string;
  sortBy: ServerSortField;
  sortDir: SortDirection;
  offlineNodesLast?: boolean;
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
    if (options.regionCode && options.regionCode !== 'all') {
      const code = extractCountryCode(item.node.region, item.node.country_code);
      if (code !== options.regionCode) return false;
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

  const placeOfflineLast = Boolean(options.offlineNodesLast);

  if (options.sortBy === 'default') {
    if (!placeOfflineLast) {
      return [...filtered];
    }
    const onlineItems = filtered.filter((item) => item.online);
    const offlineItems = filtered.filter((item) => !item.online);
    return [...onlineItems, ...offlineItems];
  }

  const multiplier = options.sortDir === 'asc' ? 1 : -1;

  return [...filtered].sort((a, b) => {
    if (placeOfflineLast && a.online !== b.online) {
      return a.online ? -1 : 1;
    }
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
  if (hours <= 0) {
    return d.toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    });
  }
  if (hours <= 24) {
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
  }
  return d.toLocaleDateString([], { month: 'short', day: 'numeric' });
}

export function getHistoryBucketMs(hours: number): number {
  if (hours <= 0) return 3 * 1000;
  if (hours <= 1) return 60 * 1000;
  if (hours <= 6) return 5 * 60 * 1000;
  if (hours <= 24) return 15 * 60 * 1000;
  if (hours <= 168) return 2 * 60 * 60 * 1000;
  return 6 * 60 * 60 * 1000;
}

/**
 * Merges historical `/api/records/load` buckets with incoming real-time live telemetry
 * samples so charts update live on every WebSocket / polling tick without distorting
 * historical X-axis spacing.
 *
 * - When `hours === 0` (Live mode), returns the raw real-time sample stream.
 * - When historical records exist, updates the trailing bucket in place with each live
 *   tick and appends new buckets as time advances past the current bucket boundary.
 * - When historical records are empty, falls back to the raw live sample buffer.
 */
export function mergeHistoryWithLiveSamples(
  history: LoadHistoryRecord[],
  liveSamples: LoadHistoryRecord[],
  hours: number
): LoadHistoryRecord[] {
  if (hours <= 0) {
    return liveSamples;
  }
  if (history.length === 0) {
    return liveSamples;
  }
  if (liveSamples.length === 0) {
    return history;
  }

  const bucketMs = getHistoryBucketMs(hours);
  const merged = [...history];

  for (const sample of liveSamples) {
    const sampleTs = Date.parse(sample.time);
    if (Number.isNaN(sampleTs)) continue;

    const sampleBucket = Math.floor(sampleTs / bucketMs);
    const last = merged[merged.length - 1];
    const lastTs = last ? Date.parse(last.time) : Number.NaN;

    if (!Number.isNaN(lastTs)) {
      const lastBucket = Math.floor(lastTs / bucketMs);
      if (sampleBucket < lastBucket) {
        // Ignore stale live samples older than the latest historical bucket
        continue;
      }
      if (sampleBucket === lastBucket) {
        // Update the trailing point in place with the latest real-time telemetry
        merged[merged.length - 1] = sample;
        continue;
      }
    }

    // Time advanced into a new bucket — append and keep window bounded
    merged.push(sample);
    if (merged.length > history.length + 24) {
      merged.shift();
    }
  }

  return merged;
}

/**
 * Aggregates per-node `/api/records/load` time series from stock Komari into a
 * global fleet series: average CPU %, aggregate Memory % (weighted by capacity),
 * and summed inbound/outbound Network throughput per time bucket.
 */
export function aggregateFleetLoadHistory(
  perNodeSeries: LoadHistoryRecord[][],
  hours: number
): LoadHistoryRecord[] {
  const nonEmpty = perNodeSeries.filter((s) => s.length > 0);
  if (nonEmpty.length === 0) return [];

  // Choose bucket granularity matching the requested time window (~48-96 points)
  const bucketMs = getHistoryBucketMs(hours);

  interface BucketAcc {
    ts: number;
    nodeCount: number;
    cpuSum: number;
    ramUsedSum: number;
    ramTotalSum: number;
    ramPercentSum: number;
    diskUsedSum: number;
    diskTotalSum: number;
    diskPercentSum: number;
    loadSum: number;
    netInSum: number;
    netOutSum: number;
    connSum: number;
  }

  const buckets = new Map<number, BucketAcc>();

  for (const series of nonEmpty) {
    // Collapse multiple samples from the same node within the same bucket first
    const perNodeBuckets = new Map<number, LoadHistoryRecord>();
    for (const rec of series) {
      const parsedTs = Date.parse(rec.time);
      if (Number.isNaN(parsedTs)) continue;
      const bucketTs = Math.floor(parsedTs / bucketMs) * bucketMs;
      perNodeBuckets.set(bucketTs, rec);
    }

    for (const [bucketTs, rec] of perNodeBuckets.entries()) {
      const existing = buckets.get(bucketTs);
      if (existing) {
        existing.nodeCount += 1;
        existing.cpuSum += rec.cpu;
        existing.ramUsedSum += rec.ram;
        existing.ramTotalSum += rec.ram_total;
        existing.ramPercentSum += rec.ram_percent;
        existing.diskUsedSum += rec.disk;
        existing.diskTotalSum += rec.disk_total;
        existing.diskPercentSum += rec.disk_percent;
        existing.loadSum += rec.load;
        existing.netInSum += rec.net_in;
        existing.netOutSum += rec.net_out;
        existing.connSum += rec.connections;
      } else {
        buckets.set(bucketTs, {
          ts: bucketTs,
          nodeCount: 1,
          cpuSum: rec.cpu,
          ramUsedSum: rec.ram,
          ramTotalSum: rec.ram_total,
          ramPercentSum: rec.ram_percent,
          diskUsedSum: rec.disk,
          diskTotalSum: rec.disk_total,
          diskPercentSum: rec.disk_percent,
          loadSum: rec.load,
          netInSum: rec.net_in,
          netOutSum: rec.net_out,
          connSum: rec.connections,
        });
      }
    }
  }

  return Array.from(buckets.values())
    .sort((a, b) => a.ts - b.ts)
    .map((b) => {
      const ramPercent =
        b.ramTotalSum > 0
          ? Math.min(100, (b.ramUsedSum / b.ramTotalSum) * 100)
          : b.ramPercentSum / b.nodeCount;
      const diskPercent =
        b.diskTotalSum > 0
          ? Math.min(100, (b.diskUsedSum / b.diskTotalSum) * 100)
          : b.diskPercentSum / b.nodeCount;

      return {
        time: new Date(b.ts).toISOString(),
        cpu: Number((b.cpuSum / b.nodeCount).toFixed(1)),
        ram: Math.round(b.ramUsedSum),
        ram_total: Math.round(b.ramTotalSum),
        ram_percent: Number(ramPercent.toFixed(1)),
        swap: 0,
        disk: Math.round(b.diskUsedSum),
        disk_total: Math.round(b.diskTotalSum),
        disk_percent: Number(diskPercent.toFixed(1)),
        load: Number((b.loadSum / b.nodeCount).toFixed(2)),
        net_in: Math.round(b.netInSum),
        net_out: Math.round(b.netOutSum),
        connections: Math.round(b.connSum),
      };
    });
}

// ============================================================================
// Ping / Latency Normalization, Theme Settings Parsing & Chart Alignment
// ============================================================================

export function parseHomePingLineCount(raw?: number | string | null): number {
  if (raw === undefined || raw === null) return Number.POSITIVE_INFINITY;
  if (typeof raw === 'string') {
    const trimmed = raw.trim().toLowerCase();
    if (!trimmed || trimmed === 'all' || trimmed === '*') return Number.POSITIVE_INFINITY;
    const num = Number(trimmed);
    if (!Number.isFinite(num)) return Number.POSITIVE_INFINITY;
    if (num <= 0) return 0;
    return Math.round(num);
  }
  if (!Number.isFinite(raw)) return Number.POSITIVE_INFINITY;
  if (raw <= 0) return 0;
  return Math.round(raw);
}

export function parseHomePingTaskOrder(
  raw?: string | Array<number | string> | null
): string[] {
  if (!raw) return [];
  let items: unknown[] = [];
  if (Array.isArray(raw)) {
    items = raw;
  } else if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed || trimmed === '[]') return [];
    if (trimmed.startsWith('[')) {
      try {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed)) items = parsed;
      } catch {
        items = trimmed.split(/[;,]/);
      }
    } else {
      items = trimmed.split(/[;,]/);
    }
  }

  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of items) {
    const token = String(item ?? '').trim();
    if (!token) continue;
    const key = token.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      out.push(token);
    }
  }
  return out;
}

export function parsePingNetworkOrder(raw?: string | null): string[] {
  if (!raw || typeof raw !== 'string') return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const part of raw.split(/[;,]/)) {
    const token = part.trim();
    if (!token) continue;
    const key = token.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      out.push(token);
    }
  }
  return out;
}

export function normalizePingHistoryResponse(raw: unknown): PingHistoryResponse {
  if (!raw || typeof raw !== 'object') {
    return { tasks: [], records: [] };
  }

  const root = raw as Record<string, unknown>;
  const payload =
    root.data && typeof root.data === 'object' && !Array.isArray(root.data)
      ? (root.data as Record<string, unknown>)
      : root;

  const rawTasks = Array.isArray(payload.tasks) ? payload.tasks : [];
  const rawRecords = Array.isArray(payload.records)
    ? payload.records
    : Array.isArray(root.data)
      ? (root.data as unknown[])
      : [];

  const taskMap = new Map<number, KomariPingTaskMeta>();
  const tasks: KomariPingTaskMeta[] = [];

  for (const item of rawTasks) {
    if (!item || typeof item !== 'object') continue;
    const t = item as Record<string, unknown>;
    const id = Number(t.id ?? t.task_id ?? 0);
    if (!Number.isFinite(id) || id <= 0) continue;
    const meta: KomariPingTaskMeta = {
      id,
      name: typeof t.name === 'string' && t.name.trim() ? t.name.trim() : `Probe #${id}`,
      type: typeof t.type === 'string' ? t.type : 'icmp',
      target: typeof t.target === 'string' ? t.target : '',
      interval: typeof t.interval === 'number' ? t.interval : undefined,
      loss: typeof t.loss === 'number' ? t.loss : undefined,
      min: typeof t.min === 'number' ? t.min : undefined,
      max: typeof t.max === 'number' ? t.max : undefined,
      avg: typeof t.avg === 'number' ? t.avg : undefined,
      latest: typeof t.latest === 'number' ? t.latest : undefined,
      p50: typeof t.p50 === 'number' ? t.p50 : undefined,
      p99: typeof t.p99 === 'number' ? t.p99 : undefined,
      total: typeof t.total === 'number' ? t.total : undefined,
    };
    taskMap.set(id, meta);
    tasks.push(meta);
  }

  const records: PingRecord[] = [];
  for (const item of rawRecords) {
    if (!item || typeof item !== 'object') continue;
    const r = item as Record<string, unknown>;
    const time = typeof r.time === 'string' ? r.time : '';
    const taskId = Number(r.task_id ?? r.id ?? 0);
    if (!time || !Number.isFinite(taskId) || taskId <= 0) continue;

    // Stock Komari sends `value` (ms, or < 0 on packet drop); preview/legacy sends `latency_ms` + `loss_percent`
    const rawVal = r.latency_ms !== undefined ? r.latency_ms : r.value;
    const numVal = rawVal === null || rawVal === undefined ? -1 : Number(rawVal);
    const isDrop = !Number.isFinite(numVal) || numVal < 0;
    const latencyMs = isDrop ? -1 : Number(numVal.toFixed(2));
    const lossPercent =
      typeof r.loss_percent === 'number' && Number.isFinite(r.loss_percent)
        ? Math.max(0, Math.min(100, r.loss_percent))
        : isDrop
          ? 100
          : 0;

    let meta = taskMap.get(taskId);
    if (!meta) {
      meta = {
        id: taskId,
        name:
          typeof r.task_name === 'string' && r.task_name.trim()
            ? r.task_name.trim()
            : `Probe #${taskId}`,
        target: typeof r.target === 'string' ? r.target : '',
        type: 'icmp',
      };
      taskMap.set(taskId, meta);
      tasks.push(meta);
    }

    records.push({
      time,
      task_id: taskId,
      task_name:
        typeof r.task_name === 'string' && r.task_name.trim() ? r.task_name.trim() : meta.name,
      target: typeof r.target === 'string' && r.target.trim() ? r.target.trim() : meta.target ?? '',
      latency_ms: latencyMs,
      loss_percent: lossPercent,
    });
  }

  tasks.sort((a, b) => a.id - b.id);
  return { tasks, records };
}

export function buildPingTaskSummaries(response: PingHistoryResponse): PingTaskSummary[] {
  const byTask = new Map<number, PingRecord[]>();
  for (const r of response.records) {
    const list = byTask.get(r.task_id) ?? [];
    list.push(r);
    byTask.set(r.task_id, list);
  }

  const allTaskIds = new Set<number>([
    ...response.tasks.map((t) => t.id),
    ...Array.from(byTask.keys()),
  ]);

  const taskMetaMap = new Map<number, KomariPingTaskMeta>(
    response.tasks.map((t) => [t.id, t])
  );

  const summaries: PingTaskSummary[] = [];

  for (const taskId of Array.from(allTaskIds).sort((a, b) => a - b)) {
    const meta = taskMetaMap.get(taskId);
    const recs = [...(byTask.get(taskId) ?? [])].sort(
      (a, b) => Date.parse(a.time) - Date.parse(b.time)
    );

    const validValues = recs
      .filter((r) => r.latency_ms >= 0 && r.loss_percent < 100)
      .map((r) => r.latency_ms);

    const droppedCount = recs.filter((r) => r.latency_ms < 0 || r.loss_percent >= 100).length;
    const lossSum = recs.reduce((acc, r) => acc + (r.latency_ms < 0 ? 100 : r.loss_percent), 0);

    const lastRec = recs[recs.length - 1];
    const latestFromRec =
      lastRec && lastRec.latency_ms >= 0 && lastRec.loss_percent < 100
        ? Number(lastRec.latency_ms.toFixed(1))
        : null;
    const latestFromMeta =
      meta?.latest !== undefined && meta.latest >= 0 ? Number(meta.latest.toFixed(1)) : null;

    const latestMs = recs.length > 0 ? latestFromRec : latestFromMeta;

    const avgMs =
      validValues.length > 0
        ? Number((validValues.reduce((a, b) => a + b, 0) / validValues.length).toFixed(1))
        : meta?.avg !== undefined && meta.avg >= 0
          ? Number(meta.avg.toFixed(1))
          : null;

    const minMs =
      validValues.length > 0
        ? Number(Math.min(...validValues).toFixed(1))
        : meta?.min !== undefined && meta.min >= 0
          ? Number(meta.min.toFixed(1))
          : null;

    const maxMs =
      validValues.length > 0
        ? Number(Math.max(...validValues).toFixed(1))
        : meta?.max !== undefined && meta.max >= 0
          ? Number(meta.max.toFixed(1))
          : null;

    const computedLoss =
      recs.length > 0
        ? Math.max(lossSum / recs.length, (droppedCount / recs.length) * 100)
        : meta?.loss ?? 0;

    summaries.push({
      taskId,
      name: meta?.name ?? recs[0]?.task_name ?? `Probe #${taskId}`,
      target: meta?.target ?? recs[0]?.target ?? '',
      type: meta?.type ?? 'icmp',
      latestMs,
      avgMs,
      minMs,
      maxMs,
      lossPercent: Number(Math.max(0, Math.min(100, computedLoss)).toFixed(1)),
      sampleCount: recs.length || meta?.total || 0,
      recentValues: recs.slice(-48).map((r) => (r.latency_ms >= 0 ? r.latency_ms : null)),
    });
  }

  return summaries;
}

export function selectHomePingTasks(
  summaries: PingTaskSummary[],
  lineCount: number,
  taskOrder?: string | Array<number | string> | null,
  networkOrder?: string | null
): PingTaskSummary[] {
  if (lineCount <= 0 || summaries.length === 0) return [];

  const pinnedTokens = parseHomePingTaskOrder(taskOrder);
  if (pinnedTokens.length > 0) {
    const picked: PingTaskSummary[] = [];
    const usedIds = new Set<number>();
    for (const token of pinnedTokens) {
      const lower = token.toLowerCase();
      const match =
        summaries.find((s) => !usedIds.has(s.taskId) && String(s.taskId) === token) ??
        summaries.find((s) => !usedIds.has(s.taskId) && s.name.toLowerCase() === lower) ??
        summaries.find((s) => !usedIds.has(s.taskId) && s.name.toLowerCase().includes(lower));
      if (match) {
        usedIds.add(match.taskId);
        picked.push(match);
        if (picked.length >= lineCount) break;
      }
    }
    return picked;
  }

  const fallbackNames = parsePingNetworkOrder(networkOrder);
  if (fallbackNames.length > 0) {
    const picked: PingTaskSummary[] = [];
    const usedIds = new Set<number>();
    for (const token of fallbackNames) {
      const lower = token.toLowerCase();
      const match =
        summaries.find((s) => !usedIds.has(s.taskId) && s.name.toLowerCase() === lower) ??
        summaries.find((s) => !usedIds.has(s.taskId) && s.name.toLowerCase().includes(lower));
      if (match) {
        usedIds.add(match.taskId);
        picked.push(match);
        if (picked.length >= lineCount) break;
      }
    }
    if (picked.length > 0) return picked;
  }

  return summaries.slice(0, lineCount);
}

export function buildPingChartSeries(
  response: PingHistoryResponse,
  summaries: PingTaskSummary[],
  hours: number
): {
  latencyData: Record<string, string | number | null>[];
  lossData: Record<string, string | number | null>[];
} {
  if (response.records.length === 0 || summaries.length === 0) {
    return { latencyData: [], lossData: [] };
  }

  const bucketMs = Math.max(60_000, Math.round(getHistoryBucketMs(hours)));
  interface BucketEntry {
    ts: number;
    values: Record<number, number[]>;
    losses: Record<number, number[]>;
  }

  const buckets = new Map<number, BucketEntry>();

  for (const r of response.records) {
    const parsedTs = Date.parse(r.time);
    if (Number.isNaN(parsedTs)) continue;
    const bucketTs = Math.floor(parsedTs / bucketMs) * bucketMs;
    let entry = buckets.get(bucketTs);
    if (!entry) {
      entry = { ts: bucketTs, values: {}, losses: {} };
      buckets.set(bucketTs, entry);
    }
    if (!entry.values[r.task_id]) entry.values[r.task_id] = [];
    if (!entry.losses[r.task_id]) entry.losses[r.task_id] = [];

    if (r.latency_ms >= 0 && r.loss_percent < 100) {
      entry.values[r.task_id].push(r.latency_ms);
      entry.losses[r.task_id].push(r.loss_percent);
    } else {
      entry.losses[r.task_id].push(100);
    }
  }

  const sorted = Array.from(buckets.values()).sort((a, b) => a.ts - b.ts);
  const latencyData: Record<string, string | number | null>[] = [];
  const lossData: Record<string, string | number | null>[] = [];

  for (const bucket of sorted) {
    const iso = new Date(bucket.ts).toISOString();
    const latRow: Record<string, string | number | null> = { time: iso };
    const lossRow: Record<string, string | number | null> = { time: iso };

    for (const s of summaries) {
      const key = `task_${s.taskId}`;
      const vals = bucket.values[s.taskId];
      const losses = bucket.losses[s.taskId];
      latRow[key] =
        vals && vals.length > 0
          ? Number((vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(1))
          : null;
      lossRow[key] =
        losses && losses.length > 0
          ? Number((losses.reduce((a, b) => a + b, 0) / losses.length).toFixed(1))
          : null;
    }

    latencyData.push(latRow);
    lossData.push(lossRow);
  }

  return { latencyData, lossData };
}

export function formatLatencyMs(ms: number | null | undefined): string {
  if (ms === null || ms === undefined || !Number.isFinite(ms) || ms < 0) {
    return 'Timeout';
  }
  return ms >= 100 ? `${Math.round(ms)} ms` : `${ms.toFixed(1)} ms`;
}

export function getLatencyTone(
  ms: number | null | undefined,
  _lossPercent = 0
): 'good' | 'warning' | 'danger' {
  if (ms === null || ms === undefined || ms < 0 || ms >= 250) {
    return 'danger';
  }
  if (ms >= 150) {
    return 'warning';
  }
  return 'good';
}

/**
 * Computes average consecutive RTT jitter (ms) across non-null adjacent samples.
 * Returns null when fewer than 2 valid consecutive samples are available.
 */
export function computeProbeJitterMs(recentValues: Array<number | null | undefined>): number | null {
  if (!Array.isArray(recentValues) || recentValues.length < 2) return null;
  let diffSum = 0;
  let pairCount = 0;

  for (let i = 1; i < recentValues.length; i++) {
    const prev = recentValues[i - 1];
    const curr = recentValues[i];
    if (
      typeof prev === 'number' &&
      Number.isFinite(prev) &&
      prev >= 0 &&
      typeof curr === 'number' &&
      Number.isFinite(curr) &&
      curr >= 0
    ) {
      diffSum += Math.abs(curr - prev);
      pairCount += 1;
    }
  }

  if (pairCount === 0) return null;
  return Number((diffSum / pairCount).toFixed(1));
}

/**
 * Computes normalized 0..100 position of `latestMs` within `[minMs, maxMs]`.
 */
export function getLatencyRangePosition(
  latestMs: number | null | undefined,
  minMs: number | null | undefined,
  maxMs: number | null | undefined
): number | null {
  if (
    latestMs === null ||
    latestMs === undefined ||
    !Number.isFinite(latestMs) ||
    latestMs < 0 ||
    minMs === null ||
    minMs === undefined ||
    !Number.isFinite(minMs) ||
    maxMs === null ||
    maxMs === undefined ||
    !Number.isFinite(maxMs)
  ) {
    return null;
  }
  const span = maxMs - minMs;
  if (span <= 0.05) return 50;
  return Math.max(0, Math.min(100, Math.round(((latestMs - minMs) / span) * 100)));
}

// ============================================================================
// CPU Steal Monitor Alignment & Visual Scaling
// ============================================================================

export function parseCpuStealMultiplier(raw?: number | string | null): number {
  if (raw === undefined || raw === null || raw === '') return 10;
  const num = Number(raw);
  if (!Number.isFinite(num) || num <= 0) return 10;
  return Math.max(1, Math.min(50, Math.round(num)));
}

/**
 * Aligns 2-minute `[from, time]` CPU Steal plugin intervals onto historical load
 * chart timestamps using time-weighted overlap. Intervals without sufficient
 * observed coverage stay `null` rather than emitting fake zeroes.
 */
export function alignStealToTimeline(
  times: string[],
  samples: StealSample[],
  bucketMs: number
): (number | null)[] {
  if (times.length === 0) return [];
  if (samples.length === 0) return times.map(() => null);

  const validSamples = samples
    .filter(
      (s) =>
        Number.isFinite(s.from) &&
        Number.isFinite(s.time) &&
        s.time > s.from &&
        Number.isFinite(s.value) &&
        s.value >= 0
    )
    .sort((a, b) => a.from - b.from);

  if (validSamples.length === 0) return times.map(() => null);

  const effectiveWindow = Math.max(bucketMs, 60_000);
  const halfWindow = effectiveWindow / 2;
  const minCoverage = effectiveWindow * 0.4;

  return times.map((iso) => {
    const center = Date.parse(iso);
    if (Number.isNaN(center)) return null;

    const winStart = center - halfWindow;
    const winEnd = center + halfWindow;

    let weightedSum = 0;
    let totalOverlap = 0;

    for (const s of validSamples) {
      if (s.time <= winStart) continue;
      if (s.from >= winEnd) break;
      const overlap = Math.min(winEnd, s.time) - Math.max(winStart, s.from);
      if (overlap > 0) {
        weightedSum += overlap * Math.max(0, Math.min(100, s.value));
        totalOverlap += overlap;
      }
    }

    if (totalOverlap < minCoverage || totalOverlap <= 0) {
      return null;
    }

    return Number((weightedSum / totalOverlap).toFixed(2));
  });
}

export function scaleStealForChart(
  realSteal: number | null | undefined,
  multiplier: number
): number | null {
  if (realSteal === null || realSteal === undefined || !Number.isFinite(realSteal)) {
    return null;
  }
  const safeMult = Number.isFinite(multiplier) && multiplier > 0 ? multiplier : 1;
  return Number(Math.min(100, Math.max(0, realSteal * safeMult)).toFixed(2));
}

/**
 * Pure linear interpolation for nullable latency series (keeps null gaps honest).
 * Used to drive 60fps rAF waveform transitions without CSS path-morph flicker.
 */
export function interpolateNullableSeries(
  from: Array<number | null>,
  to: Array<number | null>,
  progress: number
): Array<number | null> {
  const t = Math.max(0, Math.min(1, Number.isFinite(progress) ? progress : 1));
  if (t >= 1 || from.length === 0 || from.length !== to.length) {
    return to;
  }
  return to.map((targetVal, idx) => {
    const startVal = from[idx];
    if (
      targetVal === null ||
      !Number.isFinite(targetVal) ||
      startVal === null ||
      !Number.isFinite(startVal)
    ) {
      return targetVal;
    }
    return startVal + (targetVal - startVal) * t;
  });
}

/**
 * Pure linear interpolation for dual-channel network sparkline samples ({ up, down }).
 */
export function interpolateNetSamples(
  from: NodeNetSample[],
  to: NodeNetSample[],
  progress: number
): NodeNetSample[] {
  const t = Math.max(0, Math.min(1, Number.isFinite(progress) ? progress : 1));
  if (t >= 1 || from.length === 0 || from.length !== to.length) {
    return to;
  }
  return to.map((target, idx) => {
    const start = from[idx];
    return {
      up: start.up + (target.up - start.up) * t,
      down: start.down + (target.down - start.down) * t,
    };
  });
}


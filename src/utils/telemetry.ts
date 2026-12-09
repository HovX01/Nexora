import type {
  FleetExpenseSummary,
  FleetSummaryStats,
  KomariLiveMetrics,
  KomariMeResponse,
  KomariNode,
  LoadHistoryRecord,
  NodeTrafficUsage,
  RegionSummary,
  ServerOverviewItem,
  ServerSortField,
  ServerStatusFilter,
  SortDirection,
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

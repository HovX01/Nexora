export type NavSection =
  | 'overview'
  | 'servers'
  | 'groups'
  | 'network'
  | 'monitoring'
  | 'notifications'
  | 'settings';

export type TimeRangeHours = 0 | 1 | 6 | 24 | 168 | 720;

export type ThemeMode = 'dark' | 'light';

export type ServerViewMode = 'table' | 'cards';

export type EarthViewMode = 'earth' | 'earth-stop' | 'hide';

export type ServerStatusFilter = 'all' | 'online' | 'offline';

export type ServerSortField =
  | 'default'
  | 'name'
  | 'cpu'
  | 'memory'
  | 'disk'
  | 'network'
  | 'load'
  | 'uptime'
  | 'price';

export type SortDirection = 'asc' | 'desc';

/**
 * Standard Komari API response envelope.
 */
export interface KomariApiResponse<T> {
  status: 'success' | 'error';
  message: string;
  data: T;
}

/**
 * Komari public site configuration returned by GET /api/public.
 */
export interface KomariPublicSettings {
  sitename: string;
  description: string;
  theme: string;
  theme_settings: NexoraPublicThemeSettings;
  supported_time_ranges?: TimeRangeHours[];
  ping_record_preserve_time?: number;
  komari_version?: string;
}

export interface NexoraPublicThemeSettings {
  defaultTheme: ThemeMode;
  defaultServerView: ServerViewMode;
  earthViewMode?: EarthViewMode;
  offlineNodesLast?: boolean;
  showLatencyMonitor?: boolean;
  homePingLineCount?: number | string;
  homePingTaskOrder?: string | Array<number | string>;
  pingNetworkOrder?: string;
  enableCpuSteal?: boolean;
  cpuStealMultiplier?: number | string;
  cpuStealDefaultVisible?: boolean;
  showNodePrice?: boolean;
  showNodeTags?: boolean;
  showExpenseSummary?: boolean;
  refreshIntervalSeconds: number;
  brandTagline: string;
}

/**
 * Local visitor display preferences stored client-side only.
 */
export interface LocalDisplayPreferences {
  showNodePrice: boolean;
  showNodeTags: boolean;
  showExpenseSummary: boolean;
  defaultServerView: ServerViewMode;
}

/**
 * Komari authentication identity returned by GET /api/me.
 */
export interface KomariMeResponse {
  logged_in: boolean;
  username: string;
  uuid?: string;
  two_fa_enabled?: boolean;
}

/**
 * Original Komari Node metadata returned by GET /api/nodes.
 */
export interface KomariNode {
  uuid: string;
  name: string;
  hostname?: string;
  cpu_name: string;
  virtualization: string;
  arch: string;
  cpu_cores: number;
  os: string;
  kernel_version: string;
  gpu_name: string;
  region: string;
  country_code?: string;
  mem_total: number; // bytes
  swap_total: number; // bytes
  disk_total: number; // bytes
  group: string;
  /** Komari stores tags as semicolon-separated string ("prod;nvme") or array */
  tags: string | string[];
  public_remark: string;
  weight: number;
  /** Original Komari billing fields on each node */
  price?: number;
  billing_cycle?: number; // days (30=monthly, 90=quarterly, 365=yearly, -1=one-time)
  currency?: string;
  expired_at?: string | null;
  auto_renewal?: boolean;
  /** Original Komari monthly traffic quota fields (bytes & counting mode) */
  traffic_limit?: number;
  traffic_limit_type?: TrafficLimitType | string;
  ipv4?: string;
  ipv6?: string;
  remark?: string;
  interfaces?: NetworkInterfaceInfo[];
  created_at: string;
  updated_at: string;
}

export type TrafficLimitType = 'sum' | 'max' | 'min' | 'up' | 'down';

export interface NodeTrafficUsage {
  usedBytes: number;
  limitBytes: number;
  hasLimit: boolean;
  percent: number | null;
  limitType: TrafficLimitType;
  totalUp: number;
  totalDown: number;
  combinedTotal: number;
}

export interface NetworkInterfaceInfo {
  name: string;
  speed_mbps: number;
  mac?: string;
  rx_bytes: number;
  tx_bytes: number;
  status: 'up' | 'down';
}

/**
 * Real-time live telemetry payload per node (Komari /api/live & /api/recent/:uuid).
 */
export interface KomariLiveMetrics {
  uuid: string;
  cpu: {
    usage: number; // 0-100
  };
  ram: {
    total: number;
    used: number;
  };
  swap: {
    total: number;
    used: number;
  };
  load: {
    load1: number;
    load5: number;
    load15: number;
  };
  disk: {
    total: number;
    used: number;
  };
  network: {
    up: number; // bytes/sec
    down: number; // bytes/sec
    totalUp: number; // bytes
    totalDown: number; // bytes
  };
  connections: {
    tcp: number;
    udp: number;
  };
  uptime: number; // seconds
  process: number;
  updated_at: string; // ISO timestamp
}

export interface KomariLiveResponse {
  online: string[];
  data: Record<string, KomariLiveMetrics>;
  server_time: string;
}

/**
 * Merged server record used across dashboard views.
 */
export interface ServerOverviewItem {
  node: KomariNode;
  parsedTags: string[];
  monthlyNormalizedPrice: number; // normalized monthly equivalent for sorting & summary
  online: boolean;
  live: KomariLiveMetrics | null;
  cpuPercent: number;
  memPercent: number;
  diskPercent: number;
  swapPercent: number;
  load1: number;
  netUp: number;
  netDown: number;
  totalUp: number;
  totalDown: number;
  traffic: NodeTrafficUsage;
  uptime: number;
  lastHeartbeat: string;
}

/**
 * Aggregate VPS expense totals calculated directly from Komari node pricing.
 */
export interface CurrencyExpenseBreakdown {
  currency: string;
  monthlyTotal: number;
  yearlyTotal: number;
  oneTimeTotal: number;
  nodeCount: number;
}

export interface FleetExpenseSummary {
  monthlyTotal: number;
  yearlyTotal: number;
  currency: string;
  hasCurrencyConversion: boolean;
  byCurrency: CurrencyExpenseBreakdown[];
  pricedNodesCount: number;
  freeNodesCount: number;
}

/**
 * Historical metric point returned by GET /api/records/load.
 */
export interface LoadHistoryRecord {
  time: string;
  cpu: number;
  ram: number;
  ram_total: number;
  ram_percent: number;
  swap: number;
  disk: number;
  disk_total: number;
  disk_percent: number;
  load: number;
  net_in: number;
  net_out: number;
  connections: number;
}

/**
 * Komari Ping task metadata returned alongside `/api/records/ping`.
 */
export interface KomariPingTaskMeta {
  id: number;
  name: string;
  type?: string;
  target?: string;
  interval?: number;
  loss?: number;
  min?: number;
  max?: number;
  avg?: number;
  latest?: number;
  p50?: number;
  p99?: number;
  total?: number;
}

/**
 * Historical ping / latency record normalized from GET /api/records/ping.
 */
export interface PingRecord {
  time: string;
  task_id: number;
  task_name: string;
  target: string;
  latency_ms: number; // < 0 means packet loss / timeout
  loss_percent: number;
}

export interface PingHistoryResponse {
  tasks: KomariPingTaskMeta[];
  records: PingRecord[];
}

export interface PingTaskSummary {
  taskId: number;
  name: string;
  target: string;
  type: string;
  latestMs: number | null;
  avgMs: number | null;
  minMs: number | null;
  maxMs: number | null;
  lossPercent: number;
  sampleCount: number;
  recentValues: (number | null)[];
}

/**
 * CPU Steal interval sample returned by `komari-plugin-cpu-steal-monitor`.
 */
export interface StealSample {
  from: number; // unix ms
  time: number; // unix ms
  value: number; // percentage 0..100
}

export interface NodeStealSummary {
  uuid: string;
  latest: number | null;
  average: number | null;
  max: number | null;
  sampleCount: number;
  observedSeconds: number;
  coverageRatio: number;
}

/**
 * Real telemetry-derived alert item for Notifications view.
 */
export interface TelemetryAlert {
  id: string;
  nodeUuid: string;
  nodeName: string;
  severity: 'critical' | 'warning' | 'info';
  category: 'availability' | 'cpu' | 'memory' | 'disk' | 'load';
  title: string;
  detail: string;
  metricValue: string;
  timestamp: string;
  acknowledged: boolean;
}

/**
 * Aggregate fleet KPI stats calculated from real node metrics.
 */
export interface NodeNetSample {
  up: number;
  down: number;
}

export interface RegionSummary {
  code: string;
  name: string;
  total: number;
  online: number;
  netUp: number;
  netDown: number;
}

export interface FleetSummaryStats {
  totalServers: number;
  onlineServers: number;
  offlineServers: number;
  avgCpuPercent: number;
  totalMemUsed: number;
  totalMemCapacity: number;
  memPercent: number;
  totalDiskUsed: number;
  totalDiskCapacity: number;
  diskPercent: number;
  totalNetUpSpeed: number;
  totalNetDownSpeed: number;
  totalTransferredUp: number;
  totalTransferredDown: number;
  avgLoad1: number;
  totalCores: number;
}

import type {
  KomariApiResponse,
  KomariLiveMetrics,
  KomariLiveResponse,
  KomariMeResponse,
  KomariNode,
  KomariPublicSettings,
  LoadHistoryRecord,
  NodeStealSummary,
  PingHistoryResponse,
  StealSample,
  TimeRangeHours,
} from '../types/komari';
import { normalizePingHistoryResponse } from '../utils/telemetry';

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

async function requestJson<T>(url: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(url, {
    ...init,
    credentials: 'include',
  });

  const contentType = response.headers.get('content-type') || '';
  const payload = contentType.includes('application/json')
    ? await response.json()
    : null;

  if (!response.ok) {
    const message =
      (payload && typeof payload.message === 'string' && payload.message) ||
      `Request failed with status ${response.status}`;
    throw new ApiError(message, response.status);
  }

  return payload as T;
}

/**
 * Normalizes both stock Komari WebSocket `/api/clients` payloads and HTTP `/api/live` payloads
 * into a consistent KomariLiveResponse shape.
 */
export function parseKomariLivePayload(raw: unknown): KomariLiveResponse | null {
  if (!raw || typeof raw !== 'object') return null;

  const envelope = raw as Record<string, unknown>;
  const inner =
    envelope.data &&
    typeof envelope.data === 'object' &&
    ('online' in (envelope.data as Record<string, unknown>) ||
      'data' in (envelope.data as Record<string, unknown>))
      ? (envelope.data as Record<string, unknown>)
      : envelope;

  const hasOnline = Array.isArray(inner.online);
  const online = hasOnline
    ? (inner.online as unknown[]).filter((id): id is string => typeof id === 'string')
    : [];

  const rawMap =
    inner.data && typeof inner.data === 'object' && !Array.isArray(inner.data)
      ? (inner.data as Record<string, KomariLiveMetrics>)
      : null;

  if (!hasOnline && (!rawMap || Object.keys(rawMap).length === 0)) return null;

  const data: Record<string, KomariLiveMetrics> = {};
  if (rawMap) {
    for (const [uuid, metrics] of Object.entries(rawMap)) {
      if (metrics && typeof metrics === 'object') {
        const rawNet = (metrics.network ?? {}) as Record<string, unknown>;
        const totalUp = Number(rawNet.totalUp ?? rawNet.total_up ?? 0) || 0;
        const totalDown = Number(rawNet.totalDown ?? rawNet.total_down ?? 0) || 0;
        data[uuid] = {
          ...metrics,
          uuid: metrics.uuid || uuid,
          network: {
            up: Number(rawNet.up ?? 0) || 0,
            down: Number(rawNet.down ?? 0) || 0,
            totalUp,
            totalDown,
          },
        };
      }
    }
  }

  const serverTime =
    typeof inner.server_time === 'string' && inner.server_time
      ? inner.server_time
      : new Date().toISOString();

  return {
    online,
    data,
    server_time: serverTime,
  };
}

/**
 * Builds the WebSocket URL for stock Komari's real-time `/api/clients` feed.
 */
export function getKomariClientsWsUrl(): string {
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${protocol}//${window.location.host}/api/clients`;
}

/**
 * Normalizes a stock Komari `/api/records/load` record, computing `ram_percent` and
 * `disk_percent` when the backend only provides raw byte counts (`ram`, `ram_total`, `disk`, `disk_total`).
 */
export function normalizeLoadHistoryRecord(
  raw: Record<string, unknown>,
  fallbacks?: { memTotal?: number; diskTotal?: number }
): LoadHistoryRecord | null {
  const time =
    typeof raw.time === 'string' && raw.time
      ? raw.time
      : typeof raw.updated_at === 'string' && raw.updated_at
        ? raw.updated_at
        : '';
  if (!time) return null;

  const cpu = Number(raw.cpu) || 0;
  const ram = Number(raw.ram) || 0;
  const ramTotal = Number(raw.ram_total) || fallbacks?.memTotal || 0;
  const ramPercent =
    typeof raw.ram_percent === 'number' && Number.isFinite(raw.ram_percent)
      ? raw.ram_percent
      : ramTotal > 0
        ? Math.min(100, Math.max(0, (ram / ramTotal) * 100))
        : 0;

  const disk = Number(raw.disk) || 0;
  const diskTotal = Number(raw.disk_total) || fallbacks?.diskTotal || 0;
  const diskPercent =
    typeof raw.disk_percent === 'number' && Number.isFinite(raw.disk_percent)
      ? raw.disk_percent
      : diskTotal > 0
        ? Math.min(100, Math.max(0, (disk / diskTotal) * 100))
        : 0;

  return {
    time,
    cpu: Number(cpu.toFixed(1)),
    ram,
    ram_total: ramTotal,
    ram_percent: Number(ramPercent.toFixed(1)),
    swap: Number(raw.swap) || 0,
    disk,
    disk_total: diskTotal,
    disk_percent: Number(diskPercent.toFixed(1)),
    load: Number(raw.load) || 0,
    net_in: Number(raw.net_in) || 0,
    net_out: Number(raw.net_out) || 0,
    connections: Number(raw.connections) || 0,
  };
}

/**
 * Pure read-only client targeting stock, unmodified Komari endpoints.
 */
export const komariApi = {
  async getPublicSettings(): Promise<KomariPublicSettings> {
    const res = await requestJson<KomariApiResponse<KomariPublicSettings>>('/api/public');
    return res.data;
  },

  async getMe(): Promise<KomariMeResponse> {
    const raw = await requestJson<
      KomariMeResponse | KomariApiResponse<KomariMeResponse>
    >('/api/me');
    if (raw && typeof raw === 'object' && 'data' in raw && raw.data) {
      return raw.data;
    }
    return raw as KomariMeResponse;
  },

  async getNodes(): Promise<KomariNode[]> {
    const res = await requestJson<KomariApiResponse<KomariNode[]>>('/api/nodes');
    return Array.isArray(res.data) ? res.data : [];
  },

  async getLiveMetrics(): Promise<KomariLiveResponse> {
    const res = await requestJson<unknown>('/api/live');
    const parsed = parseKomariLivePayload(res);
    if (!parsed) {
      throw new ApiError('Unexpected live telemetry payload', 500);
    }
    return parsed;
  },

  async getLoadHistory(
    uuid: string,
    hours: TimeRangeHours,
    fallbacks?: { memTotal?: number; diskTotal?: number }
  ): Promise<LoadHistoryRecord[]> {
    const params = new URLSearchParams({ uuid, hours: String(hours) });
    const res = await requestJson<
      KomariApiResponse<{ records?: Record<string, unknown>[] } | Record<string, unknown>[]>
    >(`/api/records/load?${params.toString()}`);

    const rawRecords = Array.isArray(res.data)
      ? res.data
      : Array.isArray(res.data?.records)
        ? res.data.records
        : [];

    const normalized: LoadHistoryRecord[] = [];
    for (const item of rawRecords) {
      if (item && typeof item === 'object') {
        const record = normalizeLoadHistoryRecord(item, fallbacks);
        if (record) normalized.push(record);
      }
    }
    return normalized;
  },

  async getPingHistory(uuid: string, hours: TimeRangeHours): Promise<PingHistoryResponse> {
    const params = new URLSearchParams({ uuid, hours: String(hours) });
    const raw = await requestJson<unknown>(`/api/records/ping?${params.toString()}`, {
      cache: 'no-store',
    });
    return normalizePingHistoryResponse(raw);
  },

  /**
   * Optional read-only integration with `komari-plugin-cpu-steal-monitor`.
   * Gracefully returns null when the plugin is absent, disabled, or blocked.
   */
  async getCpuStealHistory(
    uuid: string,
    fromMs: number,
    toMs: number
  ): Promise<{ intervalSeconds: number; samples: StealSample[] } | null> {
    try {
      const params = new URLSearchParams({
        uuid,
        from: String(Math.floor(fromMs)),
        to: String(Math.floor(toMs)),
      });
      const response = await fetch(`/api/plugin/cpu-steal-monitor/v1/history?${params.toString()}`, {
        credentials: 'include',
      });
      if (!response.ok) return null;
      const contentType = response.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) return null;

      const raw = (await response.json()) as Record<string, unknown> | null;
      if (!raw || typeof raw !== 'object') return null;

      const payload =
        raw.data && typeof raw.data === 'object' && !Array.isArray(raw.data)
          ? (raw.data as Record<string, unknown>)
          : raw;

      const rawSamples = Array.isArray(payload.samples) ? payload.samples : [];
      const samples: StealSample[] = [];
      for (const item of rawSamples) {
        if (!item || typeof item !== 'object') continue;
        const s = item as Record<string, unknown>;
        const from = Number(s.from);
        const time = Number(s.time);
        const value = Number(s.value);
        if (Number.isFinite(from) && Number.isFinite(time) && time > from && Number.isFinite(value)) {
          samples.push({
            from,
            time,
            value: Math.max(0, Math.min(100, Number(value.toFixed(2)))),
          });
        }
      }

      return {
        intervalSeconds: Number(payload.intervalSeconds) || 120,
        samples,
      };
    } catch {
      return null;
    }
  },

  /**
   * Optional batch summary lookup from `komari-plugin-cpu-steal-monitor`.
   * Gracefully returns {} when the plugin is not installed.
   */
  async getCpuStealSummary(
    uuids: string[],
    fromMs: number,
    toMs: number
  ): Promise<Record<string, NodeStealSummary>> {
    if (uuids.length === 0) return {};
    try {
      const params = new URLSearchParams({
        uuids: uuids.join(','),
        from: String(Math.floor(fromMs)),
        to: String(Math.floor(toMs)),
      });
      const response = await fetch(`/api/plugin/cpu-steal-monitor/v1/summary?${params.toString()}`, {
        credentials: 'include',
      });
      if (!response.ok) return {};
      const contentType = response.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) return {};

      const raw = (await response.json()) as Record<string, unknown> | null;
      if (!raw || typeof raw !== 'object') return {};

      const payload =
        raw.data && typeof raw.data === 'object' && !Array.isArray(raw.data)
          ? (raw.data as Record<string, unknown>)
          : raw;

      const rawNodes = Array.isArray(payload.nodes) ? payload.nodes : [];
      const out: Record<string, NodeStealSummary> = {};
      for (const item of rawNodes) {
        if (!item || typeof item !== 'object') continue;
        const n = item as Record<string, unknown>;
        const uuid = typeof n.uuid === 'string' ? n.uuid : '';
        if (!uuid) continue;
        out[uuid] = {
          uuid,
          latest: typeof n.latest === 'number' && Number.isFinite(n.latest) ? n.latest : null,
          average: typeof n.average === 'number' && Number.isFinite(n.average) ? n.average : null,
          max: typeof n.max === 'number' && Number.isFinite(n.max) ? n.max : null,
          sampleCount: Number(n.sampleCount) || 0,
          observedSeconds: Number(n.observedSeconds) || 0,
          coverageRatio: Number(n.coverageRatio) || 0,
        };
      }
      return out;
    } catch {
      return {};
    }
  },
};

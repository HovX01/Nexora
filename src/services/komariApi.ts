import type {
  KomariApiResponse,
  KomariLiveMetrics,
  KomariLiveResponse,
  KomariMeResponse,
  KomariNode,
  KomariPublicSettings,
  LoadHistoryRecord,
  PingRecord,
  TimeRangeHours,
} from '../types/komari';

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
        data[uuid] = {
          ...metrics,
          uuid: metrics.uuid || uuid,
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
    hours: TimeRangeHours
  ): Promise<LoadHistoryRecord[]> {
    const params = new URLSearchParams({ uuid, hours: String(hours) });
    const res = await requestJson<KomariApiResponse<{ records: LoadHistoryRecord[] }>>(
      `/api/records/load?${params.toString()}`
    );
    return Array.isArray(res.data?.records) ? res.data.records : [];
  },

  async getPingHistory(uuid: string, hours: TimeRangeHours): Promise<PingRecord[]> {
    const params = new URLSearchParams({ uuid, hours: String(hours) });
    const res = await requestJson<KomariApiResponse<{ records: PingRecord[] }>>(
      `/api/records/ping?${params.toString()}`
    );
    return Array.isArray(res.data?.records) ? res.data.records : [];
  },
};

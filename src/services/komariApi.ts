import type {
  KomariApiResponse,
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
 * Pure read-only client targeting stock, unmodified Komari endpoints.
 */
export const komariApi = {
  async getPublicSettings(): Promise<KomariPublicSettings> {
    const res = await requestJson<KomariApiResponse<KomariPublicSettings>>('/api/public');
    return res.data;
  },

  async getMe(): Promise<KomariMeResponse> {
    return requestJson<KomariMeResponse>('/api/me');
  },

  async getNodes(): Promise<KomariNode[]> {
    const res = await requestJson<KomariApiResponse<KomariNode[]>>('/api/nodes');
    return Array.isArray(res.data) ? res.data : [];
  },

  async getLiveMetrics(): Promise<KomariLiveResponse> {
    const res = await requestJson<KomariApiResponse<KomariLiveResponse>>('/api/live');
    return res.data;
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

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { komariApi } from '../services/komariApi';
import type {
  KomariLiveResponse,
  KomariMeResponse,
  KomariNode,
  KomariPublicSettings,
  ServerOverviewItem,
} from '../types/komari';
import {
  computeFleetExpenseSummary,
  computeFleetStats,
  deriveTelemetryAlerts,
  extractUniqueGroups,
  extractUniqueTags,
  mergeNodesWithLive,
} from '../utils/telemetry';

export function useKomariData() {
  const [publicSettings, setPublicSettings] = useState<KomariPublicSettings | null>(null);
  const [me, setMe] = useState<KomariMeResponse>({
    logged_in: false,
    username: 'Guest',
  });
  const [nodes, setNodes] = useState<KomariNode[]>([]);
  const [liveResponse, setLiveResponse] = useState<KomariLiveResponse | null>(null);
  const [acknowledgedAlertIds, setAcknowledgedAlertIds] = useState<Set<string>>(() => new Set());

  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);

  const pollTimerRef = useRef<number | null>(null);

  const loadAll = useCallback(async (silent = false) => {
    if (!silent) {
      setRefreshing(true);
    }
    try {
      const [pub, identity, nodeList, live] = await Promise.all([
        komariApi.getPublicSettings(),
        komariApi.getMe().catch((): KomariMeResponse => ({ logged_in: false, username: 'Guest' })),
        komariApi.getNodes(),
        komariApi.getLiveMetrics(),
      ]);
      setPublicSettings(pub);
      setMe(identity);
      setNodes(nodeList);
      setLiveResponse(live);
      setLastUpdated(live.server_time);
      setError(null);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Unable to connect to Komari monitoring API.';
      setError(message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  const refreshLiveOnly = useCallback(async () => {
    try {
      const live = await komariApi.getLiveMetrics();
      setLiveResponse(live);
      setLastUpdated(live.server_time);
    } catch {
      // Preserve last known telemetry on transient background refresh error
    }
  }, []);

  useEffect(() => {
    void loadAll(false);
  }, [loadAll]);

  useEffect(() => {
    const intervalSec = Math.max(
      2,
      Math.min(30, publicSettings?.theme_settings?.refreshIntervalSeconds ?? 3)
    );
    pollTimerRef.current = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void refreshLiveOnly();
      }
    }, intervalSec * 1000);

    return () => {
      if (pollTimerRef.current !== null) {
        window.clearInterval(pollTimerRef.current);
      }
    };
  }, [publicSettings?.theme_settings?.refreshIntervalSeconds, refreshLiveOnly]);

  const servers: ServerOverviewItem[] = useMemo(() => {
    if (!liveResponse) {
      return mergeNodesWithLive(nodes, [], {});
    }
    return mergeNodesWithLive(nodes, liveResponse.online, liveResponse.data);
  }, [nodes, liveResponse]);

  const fleetStats = useMemo(() => computeFleetStats(servers), [servers]);
  const expenseSummary = useMemo(() => computeFleetExpenseSummary(servers), [servers]);
  const groups = useMemo(() => extractUniqueGroups(servers), [servers]);
  const tags = useMemo(() => extractUniqueTags(servers), [servers]);
  const alerts = useMemo(
    () => deriveTelemetryAlerts(servers, acknowledgedAlertIds),
    [servers, acknowledgedAlertIds]
  );

  const unreadAlertsCount = useMemo(
    () => alerts.filter((a) => !a.acknowledged).length,
    [alerts]
  );

  const acknowledgeAlert = useCallback((id: string) => {
    setAcknowledgedAlertIds((prev) => {
      const next = new Set(prev);
      next.add(id);
      return next;
    });
  }, []);

  const acknowledgeAllAlerts = useCallback(() => {
    setAcknowledgedAlertIds(new Set(alerts.map((a) => a.id)));
  }, [alerts]);

  return {
    publicSettings,
    me,
    nodes,
    servers,
    fleetStats,
    expenseSummary,
    groups,
    tags,
    alerts,
    unreadAlertsCount,
    loading,
    refreshing,
    error,
    lastUpdated,
    reloadAll: loadAll,
    acknowledgeAlert,
    acknowledgeAllAlerts,
  };
}

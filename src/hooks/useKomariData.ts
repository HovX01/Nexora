import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  getKomariClientsWsUrl,
  komariApi,
  parseKomariLivePayload,
} from '../services/komariApi';
import type {
  KomariLiveResponse,
  KomariMeResponse,
  KomariNode,
  KomariPublicSettings,
  NodeNetSample,
  NodeStealSummary,
  PingTaskSummary,
  ServerOverviewItem,
} from '../types/komari';
import {
  buildPingTaskSummaries,
  computeFleetExpenseSummary,
  computeFleetStats,
  computeRegionSummaries,
  deriveTelemetryAlerts,
  extractUniqueGroups,
  extractUniqueTags,
  mergeNodesWithLive,
  parseHomePingLineCount,
  selectHomePingTasks,
} from '../utils/telemetry';

type LiveTransport = 'http' | 'ws';

export function useKomariData() {
  const [publicSettings, setPublicSettings] = useState<KomariPublicSettings | null>(null);
  const [me, setMe] = useState<KomariMeResponse>({
    logged_in: false,
    username: 'Guest',
  });
  const [nodes, setNodes] = useState<KomariNode[]>([]);
  const [liveResponse, setLiveResponse] = useState<KomariLiveResponse | null>(null);
  const [acknowledgedAlertIds, setAcknowledgedAlertIds] = useState<Set<string>>(() => new Set());
  const [liveTransport, setLiveTransport] = useState<LiveTransport>('http');

  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);
  const [nodeNetHistory, setNodeNetHistory] = useState<Record<string, NodeNetSample[]>>({});
  const [fleetNetHistory, setFleetNetHistory] = useState<NodeNetSample[]>([]);
  const [nodePingSummaries, setNodePingSummaries] = useState<Record<string, PingTaskSummary[]>>({});
  const [nodeStealSummaries, setNodeStealSummaries] = useState<Record<string, NodeStealSummary>>({});
  const [manualPingTick, setManualPingTick] = useState<number>(0);

  const pollTimerRef = useRef<number | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const wsReconnectRef = useRef<number | null>(null);
  const pingInFlightRef = useRef<boolean>(false);

  const loadAll = useCallback(async (silent = false) => {
    if (!silent) {
      setRefreshing(true);
    }
    try {
      const [pub, identity, nodeList, live] = await Promise.all([
        komariApi.getPublicSettings(),
        komariApi.getMe().catch((): KomariMeResponse => ({ logged_in: false, username: 'Guest' })),
        komariApi.getNodes(),
        komariApi.getLiveMetrics().catch(() => null),
      ]);
      setPublicSettings(pub);
      setMe(identity);
      setNodes(nodeList);
      if (live) {
        setLiveResponse(live);
        setLastUpdated(live.server_time);
        setLiveTransport('http');
      } else {
        // Stock Komari servers stream live node telemetry over WebSocket /api/clients
        setLiveTransport('ws');
        if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
          wsRef.current.send('get');
        }
      }
      setError(null);
      setManualPingTick((t) => t + 1);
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
    if (liveTransport === 'ws') {
      if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        wsRef.current.send('get');
      }
      return;
    }

    try {
      const live = await komariApi.getLiveMetrics();
      setLiveResponse(live);
      setLastUpdated(live.server_time);
    } catch {
      // Preserve last known telemetry on transient background refresh error
    }
  }, [liveTransport]);

  useEffect(() => {
    void loadAll(false);
  }, [loadAll]);

  // Connect to stock Komari WebSocket `/api/clients` whenever HTTP `/api/live` is not present
  useEffect(() => {
    if (liveTransport !== 'ws') return;

    let disposed = false;

    const connect = () => {
      if (disposed) return;
      try {
        const ws = new WebSocket(getKomariClientsWsUrl());
        wsRef.current = ws;

        ws.onopen = () => {
          if (!disposed) {
            ws.send('get');
          }
        };

        ws.onmessage = (event) => {
          if (disposed || typeof event.data !== 'string') return;
          try {
            const parsed = parseKomariLivePayload(JSON.parse(event.data));
            if (parsed) {
              setLiveResponse(parsed);
              setLastUpdated(parsed.server_time);
            }
          } catch {
            // Ignore non-JSON heartbeat frames
          }
        };

        ws.onclose = () => {
          if (wsRef.current === ws) {
            wsRef.current = null;
          }
          if (!disposed) {
            wsReconnectRef.current = window.setTimeout(connect, 3000);
          }
        };

        ws.onerror = () => {
          ws.close();
        };
      } catch {
        if (!disposed) {
          wsReconnectRef.current = window.setTimeout(connect, 4000);
        }
      }
    };

    connect();

    return () => {
      disposed = true;
      if (wsReconnectRef.current !== null) {
        window.clearTimeout(wsReconnectRef.current);
        wsReconnectRef.current = null;
      }
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, [liveTransport]);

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
  const regions = useMemo(() => computeRegionSummaries(servers), [servers]);
  const groups = useMemo(() => extractUniqueGroups(servers), [servers]);
  const tags = useMemo(() => extractUniqueTags(servers), [servers]);

  // Append rolling live network samples per server & fleet for micro sparklines
  useEffect(() => {
    if (!liveResponse || servers.length === 0) return;

    setNodeNetHistory((prev) => {
      const next: Record<string, NodeNetSample[]> = { ...prev };
      for (const s of servers) {
        const list = prev[s.node.uuid] ?? [];
        const sample: NodeNetSample = { up: s.netUp, down: s.netDown };
        next[s.node.uuid] = [...list.slice(-23), sample];
      }
      return next;
    });

    setFleetNetHistory((prev) => [
      ...prev.slice(-23),
      { up: fleetStats.totalNetUpSpeed, down: fleetStats.totalNetDownSpeed },
    ]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lastUpdated]);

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

  const nodeUuidsKey = useMemo(() => nodes.map((n) => n.uuid).join(','), [nodes]);
  const showLatencyMonitor = publicSettings?.theme_settings?.showLatencyMonitor !== false;
  const homePingLineCount = parseHomePingLineCount(
    publicSettings?.theme_settings?.homePingLineCount
  );
  const homePingTaskOrder = publicSettings?.theme_settings?.homePingTaskOrder;
  const pingNetworkOrder = publicSettings?.theme_settings?.pingNetworkOrder;
  const enableCpuSteal = publicSettings?.theme_settings?.enableCpuSteal !== false;

  const refreshIntervalSeconds = Math.max(
    2,
    Math.min(30, publicSettings?.theme_settings?.refreshIntervalSeconds ?? 3)
  );
  const pingPollMs = Math.max(4, Math.min(10, refreshIntervalSeconds + 2)) * 1000;

  // Fetch lightweight 1h ping summaries for overview node cards when configured
  useEffect(() => {
    if (!showLatencyMonitor || homePingLineCount <= 0 || nodes.length === 0) {
      setNodePingSummaries({});
      return;
    }

    let cancelled = false;
    const uuids = nodes.slice(0, 32).map((n) => n.uuid);

    const syncPings = async (force = false) => {
      if (pingInFlightRef.current && !force) return;
      pingInFlightRef.current = true;
      try {
        const settled = await Promise.allSettled(
          uuids.map(async (uuid) => {
            const res = await komariApi.getPingHistory(uuid, 1);
            const allSummaries = buildPingTaskSummaries(res);
            const selected = selectHomePingTasks(
              allSummaries,
              homePingLineCount,
              homePingTaskOrder,
              pingNetworkOrder
            );
            return [uuid, selected] as const;
          })
        );
        if (cancelled) return;
        const next: Record<string, PingTaskSummary[]> = {};
        for (const r of settled) {
          if (r.status === 'fulfilled' && r.value[1].length > 0) {
            next[r.value[0]] = r.value[1];
          }
        }
        setNodePingSummaries((prev) => ({ ...prev, ...next }));
      } finally {
        pingInFlightRef.current = false;
      }
    };

    void syncPings(true);
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void syncPings(false);
      }
    }, pingPollMs);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    nodeUuidsKey,
    showLatencyMonitor,
    homePingLineCount,
    homePingTaskOrder,
    pingNetworkOrder,
    pingPollMs,
    manualPingTick,
  ]);

  // Fetch optional `komari-plugin-cpu-steal-monitor` 1h node summaries (degrades silently if absent)
  useEffect(() => {
    if (!enableCpuSteal || nodes.length === 0) {
      setNodeStealSummaries({});
      return;
    }

    let cancelled = false;
    const uuids = nodes.map((n) => n.uuid);

    const syncSteal = async () => {
      const nowMs = Date.now();
      const map = await komariApi.getCpuStealSummary(uuids, nowMs - 3600 * 1000, nowMs);
      if (!cancelled) {
        setNodeStealSummaries(map);
      }
    };

    void syncSteal();
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void syncSteal();
      }
    }, 120_000);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nodeUuidsKey, enableCpuSteal]);

  return {
    publicSettings,
    me,
    nodes,
    servers,
    fleetStats,
    expenseSummary,
    regions,
    nodeNetHistory,
    fleetNetHistory,
    nodePingSummaries,
    nodeStealSummaries,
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

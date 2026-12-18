import React, { useEffect, useState } from 'react';
import { komariApi } from '../services/komariApi';
import type {
  EarthViewMode,
  FleetExpenseSummary,
  FleetSummaryStats,
  LoadHistoryRecord,
  NodeNetSample,
  NodeStealSummary,
  PingTaskSummary,
  RegionSummary,
  ServerOverviewItem,
  ServerViewMode,
  ThemeMode,
  TimeRangeHours,
} from '../types/komari';
import {
  aggregateFleetLoadHistory,
  mergeHistoryWithLiveSamples,
} from '../utils/telemetry';
import { MonitoringChart } from '../components/charts/MonitoringChart';
import { TimeRangeSelector } from '../components/charts/TimeRangeSelector';
import { ExpenseSummary } from '../components/dashboard/ExpenseSummary';
import { FleetRegionalBar } from '../components/dashboard/FleetRegionalBar';
import { ServerDirectory } from '../components/servers/ServerDirectory';
import { LoadingSkeleton } from '../components/ui/FeedbackStates';

interface OverviewPageProps {
  servers: ServerOverviewItem[];
  groups: string[];
  tags: string[];
  regions: RegionSummary[];
  nodeNetHistory: Record<string, NodeNetSample[]>;
  fleetNetHistory: NodeNetSample[];
  nodePingSummaries: Record<string, PingTaskSummary[]>;
  nodeStealSummaries: Record<string, NodeStealSummary>;
  fleetStats: FleetSummaryStats;
  expenseSummary: FleetExpenseSummary;
  loading: boolean;
  theme: ThemeMode;
  isAdmin: boolean;
  showPrivateIp: boolean;
  lastUpdated: string | null;
  supportedRanges: TimeRangeHours[];
  defaultViewMode: ServerViewMode;
  earthViewMode: EarthViewMode;
  offlineNodesLast: boolean;
  onSelectServer: (uuid: string) => void;
}

export const OverviewPage: React.FC<OverviewPageProps> = ({
  servers,
  groups,
  tags,
  regions,
  nodeNetHistory,
  fleetNetHistory,
  nodePingSummaries,
  nodeStealSummaries,
  fleetStats,
  expenseSummary,
  loading,
  theme,
  isAdmin,
  showPrivateIp,
  lastUpdated,
  supportedRanges,
  defaultViewMode,
  earthViewMode,
  offlineNodesLast,
  onSelectServer,
}) => {
  const [rangeHours, setRangeHours] = useState<TimeRangeHours>(24);
  const [selectedRegion, setSelectedRegion] = useState<string>('all');
  const [history, setHistory] = useState<LoadHistoryRecord[]>([]);
  const [liveSamples, setLiveSamples] = useState<LoadHistoryRecord[]>([]);
  const [historyLoading, setHistoryLoading] = useState<boolean>(true);
  const [historyError, setHistoryError] = useState<string | null>(null);

  // Keep a stable list of node specs so 3s live metric updates don't re-trigger historical API calls
  const nodeSpecs = React.useMemo(
    () =>
      servers.slice(0, 16).map((s) => ({
        uuid: s.node.uuid,
        memTotal: s.node.mem_total,
        diskTotal: s.node.disk_total,
      })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [servers.map((s) => s.node.uuid).join(',')]
  );

  // Record every incoming live telemetry tick so both Fleet charts update in real time
  useEffect(() => {
    if (fleetStats.onlineServers <= 0) return;
    const sampleTime =
      lastUpdated && !Number.isNaN(Date.parse(lastUpdated))
        ? lastUpdated
        : new Date().toISOString();
    const sample: LoadHistoryRecord = {
      time: sampleTime,
      cpu: Number(fleetStats.avgCpuPercent.toFixed(1)),
      ram: Math.round(fleetStats.totalMemUsed),
      ram_total: Math.round(fleetStats.totalMemCapacity),
      ram_percent: Number(fleetStats.memPercent.toFixed(1)),
      swap: 0,
      disk: Math.round(fleetStats.totalDiskUsed),
      disk_total: Math.round(fleetStats.totalDiskCapacity),
      disk_percent: Number(fleetStats.diskPercent.toFixed(1)),
      load: Number(fleetStats.avgLoad1.toFixed(2)),
      net_in: Math.round(fleetStats.totalNetDownSpeed),
      net_out: Math.round(fleetStats.totalNetUpSpeed),
      connections: 0,
    };
    setLiveSamples((prev) => {
      const last = prev[prev.length - 1];
      if (last && last.time === sample.time) {
        return [...prev.slice(0, -1), sample];
      }
      return [...prev.slice(-59), sample];
    });
  }, [
    lastUpdated,
    fleetStats.onlineServers,
    fleetStats.avgCpuPercent,
    fleetStats.memPercent,
    fleetStats.totalNetUpSpeed,
    fleetStats.totalNetDownSpeed,
    fleetStats.totalMemUsed,
    fleetStats.totalMemCapacity,
    fleetStats.totalDiskUsed,
    fleetStats.totalDiskCapacity,
    fleetStats.diskPercent,
    fleetStats.avgLoad1,
  ]);

  const loadFleetHistory = React.useCallback(
    async (hours: TimeRangeHours, silent = false) => {
      if (hours <= 0) {
        setHistoryLoading(false);
        setHistoryError(null);
        return;
      }

      if (nodeSpecs.length === 0) {
        if (!silent) setHistoryLoading(loading);
        return;
      }

      if (!silent) {
        setHistoryLoading(true);
        setHistoryError(null);
      }
      try {
        // Query stock Komari's real per-node `/api/records/load?uuid=<uuid>&hours=<hours>` endpoint
        const settled = await Promise.allSettled(
          nodeSpecs.map((spec) =>
            komariApi.getLoadHistory(spec.uuid, hours, {
              memTotal: spec.memTotal,
              diskTotal: spec.diskTotal,
            })
          )
        );
        const seriesList = settled
          .filter(
            (r): r is PromiseFulfilledResult<LoadHistoryRecord[]> =>
              r.status === 'fulfilled' && r.value.length > 0
          )
          .map((r) => r.value);

        const aggregated = aggregateFleetLoadHistory(seriesList, hours);
        setHistory(aggregated);
        setHistoryError(null);
      } catch (err) {
        if (!silent) {
          setHistoryError(
            err instanceof Error ? err.message : 'Unable to load historical fleet metrics.'
          );
        }
      } finally {
        if (!silent) {
          setHistoryLoading(false);
        }
      }
    },
    [nodeSpecs, loading]
  );

  useEffect(() => {
    void loadFleetHistory(rangeHours, false);
  }, [rangeHours, loadFleetHistory]);

  // Periodically sync historical buckets in the background without flickering charts
  useEffect(() => {
    if (rangeHours <= 0 || nodeSpecs.length === 0) return;
    const refreshMs = rangeHours <= 1 ? 60 * 1000 : 180 * 1000;
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void loadFleetHistory(rangeHours, true);
      }
    }, refreshMs);
    return () => window.clearInterval(timer);
  }, [rangeHours, nodeSpecs.length, loadFleetHistory]);

  const effectiveHistory = React.useMemo(
    () => mergeHistoryWithLiveSamples(history, liveSamples, rangeHours),
    [history, liveSamples, rangeHours]
  );

  const resourceChartData = React.useMemo(
    () =>
      effectiveHistory.map((r) => ({
        time: r.time,
        cpu: r.cpu,
        memory: r.ram_percent,
      })),
    [effectiveHistory]
  );

  const networkChartData = React.useMemo(
    () =>
      effectiveHistory.map((r) => ({
        time: r.time,
        upload: Number((r.net_out / (1024 * 1024)).toFixed(2)),
        download: Number((r.net_in / (1024 * 1024)).toFixed(2)),
      })),
    [effectiveHistory]
  );

  const cpuStroke = theme === 'dark' ? '#E4E4E7' : '#18181B';
  const memStroke = theme === 'dark' ? '#22C55E' : '#16A34A';
  const upStroke = theme === 'dark' ? '#F97316' : '#EA580C';
  const downStroke = theme === 'dark' ? '#3B82F6' : '#2563EB';

  return (
    <div className="space-y-8">
      {/* Compact Fleet Pulse Strip + Collapsible Regional Globe Overview */}
      {loading ? (
        <div className="space-y-4">
          <LoadingSkeleton className="h-10 w-full" />
          <LoadingSkeleton className="h-40 w-full rounded-xl" />
        </div>
      ) : (
        <FleetRegionalBar
          fleetStats={fleetStats}
          regions={regions}
          fleetNetHistory={fleetNetHistory}
          selectedRegion={selectedRegion}
          earthViewMode={earthViewMode}
          onSelectRegion={setSelectedRegion}
        />
      )}

      {/* Server Directory — Primary Focus Immediately Visible */}
      <section aria-label="Server overview">
        <ServerDirectory
          servers={servers}
          nodeNetHistory={nodeNetHistory}
          nodePingSummaries={nodePingSummaries}
          nodeStealSummaries={nodeStealSummaries}
          groups={groups}
          tags={tags}
          regionCode={selectedRegion}
          onClearRegion={() => setSelectedRegion('all')}
          loading={loading}
          showPrivateIp={showPrivateIp}
          showPrice
          showTags
          offlineNodesLast={offlineNodesLast}
          defaultViewMode={defaultViewMode}
          pageSize={24}
          onSelectServer={onSelectServer}
        />
      </section>

      {/* VPS Expense Summary (Admin-only; hidden from guest visitors) */}
      <ExpenseSummary isAdmin={isAdmin} visible={isAdmin} summary={expenseSummary} />

      {/* Live Fleet Telemetry Charts */}
      <section aria-label="Fleet historical telemetry" className="space-y-3">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-sm font-semibold text-[#171717] dark:text-[#F4F4F5]">
              Fleet Telemetry
            </h2>
            <p className="text-xs text-[#71717A] dark:text-[#A1A1AA]">
              Live and historical utilization across online Komari nodes
            </p>
          </div>
          <TimeRangeSelector
            value={rangeHours}
            supportedRanges={supportedRanges}
            onChange={setRangeHours}
          />
        </div>

        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          <MonitoringChart
            title="Fleet CPU & Memory Utilization"
            subtitle="Aggregate utilization across active Komari nodes"
            data={resourceChartData}
            series={[
              { dataKey: 'cpu', label: 'CPU %', color: cpuStroke },
              { dataKey: 'memory', label: 'Memory %', color: memStroke },
            ]}
            hours={rangeHours}
            theme={theme}
            yAxisUnit="%"
            yAxisDomain={[0, 100]}
            valueFormatter={(v) => `${v.toFixed(1)}%`}
            loading={historyLoading}
            error={historyError}
            onRetry={() => void loadFleetHistory(rangeHours)}
          />

          <MonitoringChart
            title="Fleet Network Throughput"
            subtitle="Combined ingress and egress bandwidth"
            data={networkChartData}
            series={[
              { dataKey: 'upload', label: 'Upload', color: upStroke },
              { dataKey: 'download', label: 'Download', color: downStroke },
            ]}
            hours={rangeHours}
            theme={theme}
            yAxisUnit=" MB/s"
            valueFormatter={(v) => `${v.toFixed(2)} MB/s`}
            loading={historyLoading}
            error={historyError}
            onRetry={() => void loadFleetHistory(rangeHours)}
          />
        </div>
      </section>
    </div>
  );
};

import React, { useEffect, useState } from 'react';
import {
  Activity,
  Cpu,
  HardDrive,
  MemoryStick,
  Network,
  Server,
  ServerCrash,
  ServerOff,
} from 'lucide-react';
import { komariApi } from '../services/komariApi';
import type {
  FleetExpenseSummary,
  FleetSummaryStats,
  LoadHistoryRecord,
  ServerOverviewItem,
  ServerViewMode,
  ThemeMode,
  TimeRangeHours,
} from '../types/komari';
import {
  aggregateFleetLoadHistory,
  formatBytes,
  formatPercent,
  formatSpeed,
  mergeHistoryWithLiveSamples,
} from '../utils/telemetry';
import { MonitoringChart } from '../components/charts/MonitoringChart';
import { TimeRangeSelector } from '../components/charts/TimeRangeSelector';
import { ExpenseSummary } from '../components/dashboard/ExpenseSummary';
import { StatCard } from '../components/dashboard/StatCard';
import { ServerDirectory } from '../components/servers/ServerDirectory';
import { LoadingSkeleton, PageHeader } from '../components/ui/FeedbackStates';

interface OverviewPageProps {
  servers: ServerOverviewItem[];
  groups: string[];
  tags: string[];
  fleetStats: FleetSummaryStats;
  expenseSummary: FleetExpenseSummary;
  loading: boolean;
  theme: ThemeMode;
  isAdmin: boolean;
  showPrivateIp: boolean;
  lastUpdated: string | null;
  supportedRanges: TimeRangeHours[];
  defaultViewMode: ServerViewMode;
  onSelectServer: (uuid: string) => void;
}

export const OverviewPage: React.FC<OverviewPageProps> = ({
  servers,
  groups,
  tags,
  fleetStats,
  expenseSummary,
  loading,
  theme,
  isAdmin,
  showPrivateIp,
  lastUpdated,
  supportedRanges,
  defaultViewMode,
  onSelectServer,
}) => {
  const [rangeHours, setRangeHours] = useState<TimeRangeHours>(24);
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

  return (
    <div className="space-y-6">
      <PageHeader
        title="Infrastructure Overview"
        description="Real-time compute, storage, and network telemetry across monitored Komari nodes."
        actions={
          <TimeRangeSelector
            value={rangeHours}
            supportedRanges={supportedRanges}
            onChange={setRangeHours}
          />
        }
      />

      {/* Primary KPI Grid */}
      {loading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <LoadingSkeleton key={i} className="h-[108px]" />
          ))}
        </div>
      ) : (
        <section
          aria-label="Infrastructure statistics"
          className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
        >
          <StatCard
            index={0}
            title="Total Servers"
            animatedValue={fleetStats.totalServers}
            valueFormatter={(v) => String(Math.round(v))}
            subtitle={`${fleetStats.totalCores} total vCPUs across ${groups.length} groups`}
            icon={Server}
            tone="primary"
          />
          <StatCard
            index={1}
            title="Online Servers"
            animatedValue={fleetStats.onlineServers}
            valueFormatter={(v) => String(Math.round(v))}
            subtitle={
              fleetStats.totalServers > 0
                ? `${formatPercent((fleetStats.onlineServers / fleetStats.totalServers) * 100, 0)} availability`
                : 'No nodes registered'
            }
            icon={Activity}
            tone="success"
          />
          <StatCard
            index={2}
            title="Offline Servers"
            animatedValue={fleetStats.offlineServers}
            valueFormatter={(v) => String(Math.round(v))}
            subtitle={
              fleetStats.offlineServers === 0
                ? 'All nodes reporting'
                : `${fleetStats.offlineServers} missed heartbeat`
            }
            icon={fleetStats.offlineServers > 0 ? ServerCrash : ServerOff}
            tone={fleetStats.offlineServers > 0 ? 'danger' : 'default'}
          />
          <StatCard
            index={3}
            title="CPU Usage"
            animatedValue={fleetStats.avgCpuPercent}
            valueFormatter={(v) => formatPercent(v)}
            progress={fleetStats.avgCpuPercent}
            subtitle="Average across online nodes"
            icon={Cpu}
            tone={
              fleetStats.avgCpuPercent >= 85
                ? 'danger'
                : fleetStats.avgCpuPercent >= 70
                  ? 'warning'
                  : 'primary'
            }
          />
          <StatCard
            index={4}
            title="Memory Usage"
            animatedValue={fleetStats.memPercent}
            valueFormatter={(v) => formatPercent(v)}
            progress={fleetStats.memPercent}
            subtitle={`${formatBytes(fleetStats.totalMemUsed)} / ${formatBytes(fleetStats.totalMemCapacity)}`}
            icon={MemoryStick}
            tone={
              fleetStats.memPercent >= 85
                ? 'danger'
                : fleetStats.memPercent >= 70
                  ? 'warning'
                  : 'default'
            }
          />
          <StatCard
            index={5}
            title="Disk Usage"
            animatedValue={fleetStats.diskPercent}
            valueFormatter={(v) => formatPercent(v)}
            progress={fleetStats.diskPercent}
            subtitle={`${formatBytes(fleetStats.totalDiskUsed)} / ${formatBytes(fleetStats.totalDiskCapacity)}`}
            icon={HardDrive}
            tone={
              fleetStats.diskPercent >= 85
                ? 'danger'
                : fleetStats.diskPercent >= 75
                  ? 'warning'
                  : 'default'
            }
          />
          <StatCard
            index={6}
            title="Network Traffic"
            animatedValue={fleetStats.totalNetUpSpeed + fleetStats.totalNetDownSpeed}
            valueFormatter={(v) => formatSpeed(v)}
            subtitle={`Up ${formatSpeed(fleetStats.totalNetUpSpeed)} · Down ${formatSpeed(fleetStats.totalNetDownSpeed)}`}
            icon={Network}
            tone="primary"
          />
          <StatCard
            index={7}
            title="System Load"
            animatedValue={fleetStats.avgLoad1}
            valueFormatter={(v) => v.toFixed(2)}
            subtitle="Average 1-minute load"
            icon={Activity}
            tone="default"
          />
        </section>
      )}

      {/* VPS Expense Summary (Admin-only; hidden from guest visitors) */}
      <ExpenseSummary isAdmin={isAdmin} visible={isAdmin} summary={expenseSummary} />

      {/* Fleet Telemetry Charts */}
      <section aria-label="Fleet historical telemetry" className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <MonitoringChart
          title="Fleet CPU & Memory Utilization"
          subtitle="Aggregate utilization across active Komari nodes"
          data={resourceChartData}
          series={[
            {
              dataKey: 'cpu',
              label: 'CPU %',
              color: theme === 'dark' ? '#6366F1' : '#4F46E5',
            },
            {
              dataKey: 'memory',
              label: 'Memory %',
              color: theme === 'dark' ? '#22C55E' : '#16A34A',
            },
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
            {
              dataKey: 'upload',
              label: 'Upload',
              color: theme === 'dark' ? '#6366F1' : '#4F46E5',
            },
            {
              dataKey: 'download',
              label: 'Download',
              color: theme === 'dark' ? '#22C55E' : '#16A34A',
            },
          ]}
          hours={rangeHours}
          theme={theme}
          yAxisUnit=" MB/s"
          valueFormatter={(v) => `${v.toFixed(2)} MB/s`}
          loading={historyLoading}
          error={historyError}
          onRetry={() => void loadFleetHistory(rangeHours)}
        />
      </section>

      {/* Server Overview Directory */}
      <section aria-label="Server overview" className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
            Monitored Servers
          </h2>
          <span className="font-mono text-xs tabular-nums text-[#64748B] dark:text-[#94A3B8]">
            {fleetStats.onlineServers} online · {fleetStats.totalServers} total
          </span>
        </div>

        <ServerDirectory
          servers={servers}
          groups={groups}
          tags={tags}
          loading={loading}
          showPrivateIp={showPrivateIp}
          showPrice
          showTags
          defaultViewMode={defaultViewMode}
          pageSize={20}
          onSelectServer={onSelectServer}
        />
      </section>
    </div>
  );
};

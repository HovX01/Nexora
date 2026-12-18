import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Cpu,
  Globe,
  HardDrive,
  Network,
  Server,
  Tag,
} from 'lucide-react';
import { komariApi } from '../services/komariApi';
import type {
  LoadHistoryRecord,
  NodeStealSummary,
  PingHistoryResponse,
  ServerOverviewItem,
  StealSample,
  ThemeMode,
  TimeRangeHours,
} from '../types/komari';
import { cn } from '../utils/cn';
import {
  alignStealToTimeline,
  buildPingChartSeries,
  buildPingTaskSummaries,
  computeProbeJitterMs,
  extractCountryCode,
  formatBillingCycleLabel,
  formatBytes,
  formatExpirationInfo,
  formatLatencyMs,
  formatNodePriceDisplay,
  formatRelativeHeartbeat,
  formatSpeed,
  formatTrafficLimitTypeLabel,
  formatUptime,
  getHistoryBucketMs,
  getLatencyTone,
  mergeHistoryWithLiveSamples,
  parseCpuStealMultiplier,
  scaleStealForChart,
} from '../utils/telemetry';
import { MonitoringChart, type ChartSeriesDef } from '../components/charts/MonitoringChart';
import { TimeRangeSelector } from '../components/charts/TimeRangeSelector';
import { AnimatedNumber } from '../components/ui/AnimatedNumber';
import { Button } from '../components/ui/Button';
import { CountryFlag } from '../components/ui/CountryFlag';
import { LoadingSkeleton } from '../components/ui/FeedbackStates';
import { LatencyBeacon, LatencyProbeWave } from '../components/ui/LatencyVisuals';
import { ResourceProgress } from '../components/ui/ResourceProgress';
import { StatusBadge } from '../components/ui/StatusBadge';
import { TelemetryGauge } from '../components/ui/TelemetryGauge';

interface ServerDetailsPageProps {
  server: ServerOverviewItem;
  theme: ThemeMode;
  showPrivateIp: boolean;
  showPrice: boolean;
  showTags: boolean;
  lastUpdated: string | null;
  supportedRanges: TimeRangeHours[];
  pingPreserveHours?: number;
  showLatencyMonitor?: boolean;
  stealSummary?: NodeStealSummary | null;
  enableCpuSteal?: boolean;
  cpuStealMultiplier?: number | string;
  cpuStealDefaultVisible?: boolean;
  refreshIntervalSeconds?: number;
  onBack: () => void;
}

const PING_PALETTE_LIGHT = [
  '#2563EB', // blue
  '#059669', // emerald
  '#D97706', // amber
  '#7C3AED', // violet
  '#DC2626', // red
  '#0891B2', // cyan
];

const PING_PALETTE_DARK = [
  '#60A5FA',
  '#34D399',
  '#FBBF24',
  '#A78BFA',
  '#F87171',
  '#22D3EE',
];

export const ServerDetailsPage: React.FC<ServerDetailsPageProps> = ({
  server,
  theme,
  showPrivateIp,
  showPrice,
  showTags,
  lastUpdated,
  supportedRanges,
  pingPreserveHours,
  showLatencyMonitor = true,
  stealSummary = null,
  enableCpuSteal = true,
  cpuStealMultiplier = 10,
  cpuStealDefaultVisible = true,
  refreshIntervalSeconds = 3,
  onBack,
}) => {
  const { node, online, live, parsedTags } = server;
  const [rangeHours, setRangeHours] = useState<TimeRangeHours>(24);
  const [records, setRecords] = useState<LoadHistoryRecord[]>([]);
  const [liveSamples, setLiveSamples] = useState<LoadHistoryRecord[]>([]);
  const [loadingHistory, setLoadingHistory] = useState<boolean>(true);
  const [historyError, setHistoryError] = useState<string | null>(null);

  const [stealSamples, setStealSamples] = useState<StealSample[]>([]);
  const [pingResponse, setPingResponse] = useState<PingHistoryResponse>({
    tasks: [],
    records: [],
  });
  const [loadingPing, setLoadingPing] = useState<boolean>(false);
  const [pingError, setPingError] = useState<string | null>(null);
  const [pingChartAnimate, setPingChartAnimate] = useState<boolean>(true);
  const pingInFlightRef = React.useRef<boolean>(false);

  const priceInfo = formatNodePriceDisplay(node.price, node.currency, node.billing_cycle);
  const expInfo = formatExpirationInfo(node.expired_at, node.auto_renewal);

  // Reset rolling live samples when navigating to a different server
  useEffect(() => {
    setLiveSamples([]);
  }, [node.uuid]);

  // Append each real-time tick for this node so detail charts update live
  useEffect(() => {
    if (!online || !live) return;
    const sampleTime =
      lastUpdated && !Number.isNaN(Date.parse(lastUpdated))
        ? lastUpdated
        : live.updated_at || new Date().toISOString();
    const sample: LoadHistoryRecord = {
      time: sampleTime,
      cpu: Number(server.cpuPercent.toFixed(1)),
      ram: Math.round(live.ram.used),
      ram_total: Math.round(live.ram.total || node.mem_total),
      ram_percent: Number(server.memPercent.toFixed(1)),
      swap: Math.round(live.swap.used),
      disk: Math.round(live.disk.used),
      disk_total: Math.round(live.disk.total || node.disk_total),
      disk_percent: Number(server.diskPercent.toFixed(1)),
      load: Number(server.load1.toFixed(2)),
      net_in: Math.round(server.netDown),
      net_out: Math.round(server.netUp),
      connections: live.connections.tcp,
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
    online,
    live,
    node.mem_total,
    node.disk_total,
    server.cpuPercent,
    server.memPercent,
    server.diskPercent,
    server.load1,
    server.netUp,
    server.netDown,
  ]);

  const fetchHistory = useCallback(
    async (hours: TimeRangeHours, silent = false) => {
      if (hours <= 0) {
        setLoadingHistory(false);
        setHistoryError(null);
        return;
      }

      if (!silent) {
        setLoadingHistory(true);
        setHistoryError(null);
      }
      try {
        const res = await komariApi.getLoadHistory(node.uuid, hours, {
          memTotal: node.mem_total,
          diskTotal: node.disk_total,
        });
        setRecords(res);
        setHistoryError(null);
      } catch (err) {
        if (!silent) {
          setHistoryError(
            err instanceof Error ? err.message : 'Unable to fetch server historical records.'
          );
        }
      } finally {
        if (!silent) {
          setLoadingHistory(false);
        }
      }
    },
    [node.uuid, node.mem_total, node.disk_total]
  );

  const effectivePingHours: TimeRangeHours = useMemo(() => {
    const baseHours = rangeHours <= 0 ? 1 : rangeHours;
    if (
      typeof pingPreserveHours === 'number' &&
      Number.isFinite(pingPreserveHours) &&
      pingPreserveHours > 0 &&
      baseHours > pingPreserveHours
    ) {
      const candidates = ([720, 168, 24, 6, 1] as TimeRangeHours[]).filter(
        (h) => h <= pingPreserveHours
      );
      return candidates[0] ?? 1;
    }
    return baseHours as TimeRangeHours;
  }, [rangeHours, pingPreserveHours]);

  const fetchStealHistory = useCallback(
    async (hours: TimeRangeHours) => {
      if (!enableCpuSteal) {
        setStealSamples([]);
        return;
      }
      const spanHours = hours <= 0 ? 1 : hours;
      const toMs = Date.now();
      const fromMs = toMs - spanHours * 3600 * 1000;
      const res = await komariApi.getCpuStealHistory(node.uuid, fromMs, toMs);
      setStealSamples(res?.samples ?? []);
    },
    [node.uuid, enableCpuSteal]
  );

  const fetchPingHistory = useCallback(
    async (hours: TimeRangeHours, silent = false) => {
      if (!showLatencyMonitor) {
        setPingResponse({ tasks: [], records: [] });
        setLoadingPing(false);
        setPingError(null);
        return;
      }
      if (silent && pingInFlightRef.current) {
        return;
      }
      pingInFlightRef.current = true;
      if (!silent) {
        setLoadingPing(true);
        setPingError(null);
      }
      setPingChartAnimate(true);
      try {
        const res = await komariApi.getPingHistory(node.uuid, hours);
        setPingResponse(res);
        setPingError(null);
      } catch (err) {
        if (!silent) {
          setPingError(
            err instanceof Error ? err.message : 'Unable to fetch ping latency records.'
          );
        }
      } finally {
        pingInFlightRef.current = false;
        if (!silent) {
          setLoadingPing(false);
        }
      }
    },
    [node.uuid, showLatencyMonitor]
  );

  useEffect(() => {
    void fetchHistory(rangeHours, false);
    void fetchStealHistory(rangeHours);
  }, [rangeHours, fetchHistory, fetchStealHistory]);

  useEffect(() => {
    void fetchPingHistory(effectivePingHours, false);
  }, [effectivePingHours, fetchPingHistory]);

  useEffect(() => {
    const refreshMs = rangeHours <= 1 ? 60 * 1000 : 180 * 1000;
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        if (rangeHours > 0) {
          void fetchHistory(rangeHours, true);
        }
        void fetchStealHistory(rangeHours);
      }
    }, refreshMs);
    return () => window.clearInterval(timer);
  }, [rangeHours, fetchHistory, fetchStealHistory]);

  // Fast live auto-update timer specifically for latency / ping ms & waveforms
  useEffect(() => {
    if (!showLatencyMonitor) return;
    const safeSec = Math.max(2, Math.min(30, refreshIntervalSeconds));
    const pingRefreshMs = Math.max(3, Math.min(10, safeSec + 1)) * 1000;
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void fetchPingHistory(effectivePingHours, true);
      }
    }, pingRefreshMs);
    return () => window.clearInterval(timer);
  }, [showLatencyMonitor, effectivePingHours, refreshIntervalSeconds, fetchPingHistory]);

  const effectiveRecords = useMemo(
    () => mergeHistoryWithLiveSamples(records, liveSamples, rangeHours),
    [records, liveSamples, rangeHours]
  );

  const multiplier = useMemo(
    () => parseCpuStealMultiplier(cpuStealMultiplier),
    [cpuStealMultiplier]
  );

  const alignedSteal = useMemo(() => {
    if (!enableCpuSteal || stealSamples.length === 0 || effectiveRecords.length === 0) {
      return [] as (number | null)[];
    }
    return alignStealToTimeline(
      effectiveRecords.map((r) => r.time),
      stealSamples,
      getHistoryBucketMs(rangeHours)
    );
  }, [enableCpuSteal, stealSamples, effectiveRecords, rangeHours]);

  const hasStealData = useMemo(
    () => alignedSteal.some((v) => v !== null),
    [alignedSteal]
  );

  const latestStealValue = useMemo(() => {
    for (let i = alignedSteal.length - 1; i >= 0; i--) {
      const val = alignedSteal[i];
      if (val !== null) return val;
    }
    if (stealSamples.length > 0) {
      return stealSamples[stealSamples.length - 1].value;
    }
    return stealSummary?.latest ?? null;
  }, [alignedSteal, stealSamples, stealSummary]);

  const maxStealValue = useMemo(() => {
    const finite = alignedSteal.filter((v): v is number => v !== null);
    if (finite.length > 0) return Math.max(...finite);
    if (stealSamples.length > 0) return Math.max(...stealSamples.map((s) => s.value));
    return stealSummary?.max ?? null;
  }, [alignedSteal, stealSamples, stealSummary]);

  const cpuData = useMemo(
    () =>
      effectiveRecords.map((r, idx) => {
        const realSteal = hasStealData ? alignedSteal[idx] ?? null : null;
        return {
          time: r.time,
          cpu: r.cpu,
          ...(hasStealData
            ? {
                stealScaled: scaleStealForChart(realSteal, multiplier),
                stealReal: realSteal,
              }
            : {}),
        };
      }),
    [effectiveRecords, hasStealData, alignedSteal, multiplier]
  );

  const memData = useMemo(
    () => effectiveRecords.map((r) => ({ time: r.time, ram: r.ram_percent })),
    [effectiveRecords]
  );
  const netData = useMemo(
    () =>
      effectiveRecords.map((r) => ({
        time: r.time,
        upload: Number((r.net_out / (1024 * 1024)).toFixed(2)),
        download: Number((r.net_in / (1024 * 1024)).toFixed(2)),
      })),
    [effectiveRecords]
  );
  const diskData = useMemo(
    () => effectiveRecords.map((r) => ({ time: r.time, disk: r.disk_percent })),
    [effectiveRecords]
  );
  const loadData = useMemo(
    () => effectiveRecords.map((r) => ({ time: r.time, load: r.load })),
    [effectiveRecords]
  );

  const pingSummaries = useMemo(
    () => buildPingTaskSummaries(pingResponse),
    [pingResponse]
  );

  const { latencyData, lossData } = useMemo(
    () => buildPingChartSeries(pingResponse, pingSummaries, effectivePingHours),
    [pingResponse, pingSummaries, effectivePingHours]
  );

  const pingPalette = theme === 'dark' ? PING_PALETTE_DARK : PING_PALETTE_LIGHT;

  const pingChartSeries: ChartSeriesDef[] = useMemo(
    () =>
      pingSummaries.map((task, idx) => ({
        dataKey: `task_${task.taskId}`,
        label: task.name,
        color: pingPalette[idx % pingPalette.length],
        toggleable: true,
        defaultVisible: true,
      })),
    [pingSummaries, pingPalette]
  );

  const primaryColor = theme === 'dark' ? '#E4E4E7' : '#18181B';
  const stealColor = theme === 'dark' ? '#A78BFA' : '#7C3AED';
  const successColor = theme === 'dark' ? '#22C55E' : '#16A34A';
  const warningColor = theme === 'dark' ? '#F59E0B' : '#D97706';
  const upColor = theme === 'dark' ? '#F97316' : '#EA580C';
  const downColor = theme === 'dark' ? '#3B82F6' : '#2563EB';

  const cpuSeries: ChartSeriesDef[] = useMemo(() => {
    const base: ChartSeriesDef[] = [{ dataKey: 'cpu', label: 'CPU %', color: primaryColor }];
    if (hasStealData) {
      base.push({
        dataKey: 'stealScaled',
        displayDataKey: 'stealReal',
        label: multiplier > 1 ? `Steal (×${multiplier})` : 'Steal %',
        color: stealColor,
        dashed: true,
        toggleable: true,
        defaultVisible: cpuStealDefaultVisible,
        valueFormatter: (v) => `${v.toFixed(2)}%`,
      });
    }
    return base;
  }, [primaryColor, stealColor, hasStealData, multiplier, cpuStealDefaultVisible]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <Button
            type="button"
            variant="secondary"
            size="icon"
            onClick={onBack}
            aria-label="Back to server list"
            className="mt-0.5 shrink-0"
          >
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <CountryFlag
                code={extractCountryCode(node.region, node.country_code)}
                title={node.region}
                size="lg"
              />
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#171717] dark:text-[#F4F4F5]">
                {node.name}
              </h1>
              <StatusBadge status={online ? 'online' : 'offline'} />
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#71717A] dark:text-[#A1A1AA]">
              {node.hostname && (
                <>
                  <span className="font-mono">{node.hostname}</span>
                  <span aria-hidden="true">·</span>
                </>
              )}
              <span>{node.region}</span>
              <span aria-hidden="true">·</span>
              <span>{node.group}</span>
              <span aria-hidden="true">·</span>
              <span>Heartbeat {formatRelativeHeartbeat(server.lastHeartbeat)}</span>
            </div>
            {showTags && parsedTags.length > 0 && (
              <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-mono text-[#71717A] dark:text-[#A1A1AA]">
                <Tag className="h-3.5 w-3.5 shrink-0 opacity-70" aria-hidden="true" />
                {parsedTags.map((tag, idx) => (
                  <React.Fragment key={tag}>
                    {idx > 0 && (
                      <span aria-hidden="true" className="opacity-40">
                        /
                      </span>
                    )}
                    <span>#{tag}</span>
                  </React.Fragment>
                ))}
              </div>
            )}
          </div>
        </div>

        <TimeRangeSelector
          value={rangeHours}
          supportedRanges={supportedRanges}
          onChange={setRangeHours}
        />
      </div>

      {/* System Overview + Resource Monitoring */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Hardware, Plan & System Specs */}
        <section className="lg:col-span-5 rounded-xl border border-[#E8E6E1] dark:border-[#27272A] bg-[#FFFFFF] dark:bg-[#151518] p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#171717] dark:text-[#F4F4F5]">
              System &amp; Plan Details
            </h2>
            <Server className="h-4 w-4 text-[#71717A] dark:text-[#A1A1AA]" aria-hidden="true" />
          </div>

          <dl className="divide-y divide-[#F0EEE9] dark:divide-[#222226] text-xs">
            <div className="flex items-center justify-between gap-4 py-2.5">
              <dt className="text-[#71717A] dark:text-[#A1A1AA]">Operating System</dt>
              <dd className="font-medium text-right text-[#171717] dark:text-[#F4F4F5]">
                {node.os}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4 py-2.5">
              <dt className="text-[#71717A] dark:text-[#A1A1AA]">Kernel Version</dt>
              <dd className="font-mono text-right text-[#171717] dark:text-[#F4F4F5]">
                {node.kernel_version}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4 py-2.5">
              <dt className="text-[#71717A] dark:text-[#A1A1AA]">Processor</dt>
              <dd className="text-right font-medium text-[#171717] dark:text-[#F4F4F5] truncate max-w-[220px]">
                {node.cpu_cores} vCPU · {node.cpu_name}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4 py-2.5">
              <dt className="text-[#71717A] dark:text-[#A1A1AA]">Architecture / Virt</dt>
              <dd className="font-mono text-right text-[#171717] dark:text-[#F4F4F5]">
                {node.arch} · {node.virtualization}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4 py-2.5">
              <dt className="text-[#71717A] dark:text-[#A1A1AA]">Uptime</dt>
              <dd className="font-mono tabular-nums text-right text-[#171717] dark:text-[#F4F4F5]">
                {formatUptime(server.uptime)}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4 py-2.5">
              <dt className="text-[#71717A] dark:text-[#A1A1AA]">Location</dt>
              <dd className="inline-flex items-center gap-1 font-medium text-[#171717] dark:text-[#F4F4F5]">
                <Globe className="h-3.5 w-3.5 text-[#71717A]" aria-hidden="true" />
                {node.region}
              </dd>
            </div>
            {showPrice && (
              <>
                <div className="flex items-center justify-between gap-4 py-2.5">
                  <dt className="text-[#71717A] dark:text-[#A1A1AA]">Plan Price</dt>
                  <dd className="font-mono font-semibold tabular-nums text-right text-[#171717] dark:text-[#F4F4F5]">
                    {priceInfo.main}
                    {priceInfo.cycle && (
                      <span
                        className={cn(
                          'font-normal text-[#71717A] dark:text-[#A1A1AA]',
                          priceInfo.cycle.startsWith('/') ? 'ml-0.5' : 'ml-1.5'
                        )}
                      >
                        {priceInfo.cycle}
                      </span>
                    )}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-4 py-2.5">
                  <dt className="text-[#71717A] dark:text-[#A1A1AA]">Billing Cycle</dt>
                  <dd className="text-right text-[#171717] dark:text-[#F4F4F5]">
                    {formatBillingCycleLabel(node.billing_cycle)}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-4 py-2.5">
                  <dt className="text-[#71717A] dark:text-[#A1A1AA]">Renewal / Expiry</dt>
                  <dd
                    className={cn(
                      'font-mono tabular-nums text-right',
                      expInfo.tone === 'danger'
                        ? 'text-[#DC2626] dark:text-[#EF4444]'
                        : expInfo.tone === 'warning'
                          ? 'text-[#D97706] dark:text-[#F59E0B]'
                          : 'text-[#171717] dark:text-[#F4F4F5]'
                    )}
                  >
                    {expInfo.text}
                    {node.expired_at && (
                      <span className="ml-1.5 text-[#71717A] dark:text-[#A1A1AA]">
                        ({new Date(node.expired_at).toLocaleDateString()})
                      </span>
                    )}
                  </dd>
                </div>
              </>
            )}
            {showPrivateIp && node.ipv4 && (
              <div className="flex items-center justify-between gap-4 py-2.5">
                <dt className="text-[#71717A] dark:text-[#A1A1AA]">IPv4</dt>
                <dd className="font-mono tabular-nums text-right text-[#171717] dark:text-[#F4F4F5]">
                  {node.ipv4}
                </dd>
              </div>
            )}
          </dl>
        </section>

        {/* Live Resource Monitoring */}
        <section className="lg:col-span-7 rounded-xl border border-[#E8E6E1] dark:border-[#27272A] bg-[#FFFFFF] dark:bg-[#151518] p-5 flex flex-col justify-between">
          <div>
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-[#171717] dark:text-[#F4F4F5]">
                Resource Utilization
              </h2>
              <Cpu className="h-4 w-4 text-[#71717A] dark:text-[#A1A1AA]" aria-hidden="true" />
            </div>

            <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <TelemetryGauge
                label="CPU"
                value={server.cpuPercent}
                detail={`${node.cpu_cores} vCPU`}
                active={online}
              />
              <TelemetryGauge
                label="Memory"
                value={server.memPercent}
                detail={formatBytes(live?.ram.used ?? 0)}
                active={online}
              />
              <TelemetryGauge
                label="Disk"
                value={server.diskPercent}
                detail={formatBytes(live?.disk.used ?? 0)}
                active={online}
              />
              <TelemetryGauge
                label="Swap"
                value={server.swapPercent}
                detail={formatBytes(live?.swap.used ?? 0)}
                active={online}
              />
            </div>

            <div className="space-y-3.5">
              <ResourceProgress
                label="CPU Utilization"
                value={server.cpuPercent}
                detail={`${node.cpu_cores} cores`}
                active={online}
              />
              <ResourceProgress
                label="Memory Utilization"
                value={server.memPercent}
                detail={`${formatBytes(live?.ram.used ?? 0)} / ${formatBytes(node.mem_total)}`}
                active={online}
              />
              <ResourceProgress
                label="Disk Storage"
                value={server.diskPercent}
                detail={`${formatBytes(live?.disk.used ?? 0)} / ${formatBytes(node.disk_total)}`}
                active={online}
              />
              <ResourceProgress
                label="Swap Usage"
                value={server.swapPercent}
                detail={`${formatBytes(live?.swap.used ?? 0)} / ${formatBytes(node.swap_total)}`}
                active={online}
              />
            </div>
          </div>

          <div
            className={cn(
              'mt-5 grid gap-3 border-t border-[#F0EEE9] dark:border-[#222226] pt-4',
              latestStealValue !== null ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-3'
            )}
          >
            <div>
              <div className="text-[11px] font-medium text-[#71717A] dark:text-[#A1A1AA]">
                Load (1m / 5m / 15m)
              </div>
              <div className="mt-1 font-mono text-sm font-semibold tabular-nums text-[#171717] dark:text-[#F4F4F5]">
                {live
                  ? `${live.load.load1.toFixed(2)} / ${live.load.load5.toFixed(2)} / ${live.load.load15.toFixed(2)}`
                  : '0.00 / 0.00 / 0.00'}
              </div>
            </div>
            <div>
              <div className="text-[11px] font-medium text-[#71717A] dark:text-[#A1A1AA]">
                Processes
              </div>
              <div className="mt-1 font-mono text-sm font-semibold tabular-nums text-[#171717] dark:text-[#F4F4F5]">
                {live?.process ?? 0}
              </div>
            </div>
            <div>
              <div className="text-[11px] font-medium text-[#71717A] dark:text-[#A1A1AA]">
                TCP / UDP Sockets
              </div>
              <div className="mt-1 font-mono text-sm font-semibold tabular-nums text-[#171717] dark:text-[#F4F4F5]">
                {live ? `${live.connections.tcp} / ${live.connections.udp}` : '0 / 0'}
              </div>
            </div>
            {latestStealValue !== null && (
              <div data-testid="details-cpu-steal-stat">
                <div className="text-[11px] font-medium text-[#71717A] dark:text-[#A1A1AA]">
                  CPU Steal
                </div>
                <div className="mt-1 flex items-baseline gap-1.5 font-mono text-sm font-semibold tabular-nums">
                  <span
                    className={cn(
                      latestStealValue >= 5
                        ? 'text-[#DC2626] dark:text-[#EF4444]'
                        : latestStealValue >= 2
                          ? 'text-[#D97706] dark:text-[#F59E0B]'
                          : 'text-[#7C3AED] dark:text-[#A78BFA]'
                    )}
                  >
                    {latestStealValue.toFixed(2)}%
                  </span>
                  {maxStealValue !== null && (
                    <span className="text-[11px] font-normal text-[#71717A] dark:text-[#A1A1AA]">
                      max {maxStealValue.toFixed(1)}%
                    </span>
                  )}
                </div>
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Network Monitoring Section */}
      <section className="rounded-xl border border-[#E8E6E1] dark:border-[#27272A] bg-[#FFFFFF] dark:bg-[#151518] p-5">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[#171717] dark:text-[#F4F4F5]">
            Network Telemetry &amp; Interfaces
          </h2>
          <Network className="h-4 w-4 text-[#71717A] dark:text-[#A1A1AA]" aria-hidden="true" />
        </div>

        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <div className="rounded-lg border border-[#F0EEE9] dark:border-[#222226] bg-[#FAF9F7] dark:bg-[#111114] p-3.5">
            <div className="flex items-center gap-1.5 text-xs text-[#71717A] dark:text-[#A1A1AA]">
              <ArrowUp
                className="h-3.5 w-3.5 text-[#EA580C] dark:text-[#F97316]"
                aria-hidden="true"
              />
              <span>Upload Speed</span>
            </div>
            <div className="mt-1.5 font-mono text-lg font-semibold tabular-nums text-[#171717] dark:text-[#F4F4F5]">
              <AnimatedNumber value={server.netUp} format={(v) => formatSpeed(v)} />
            </div>
          </div>

          <div className="rounded-lg border border-[#F0EEE9] dark:border-[#222226] bg-[#FAF9F7] dark:bg-[#111114] p-3.5">
            <div className="flex items-center gap-1.5 text-xs text-[#71717A] dark:text-[#A1A1AA]">
              <ArrowDown
                className="h-3.5 w-3.5 text-[#2563EB] dark:text-[#3B82F6]"
                aria-hidden="true"
              />
              <span>Download Speed</span>
            </div>
            <div className="mt-1.5 font-mono text-lg font-semibold tabular-nums text-[#171717] dark:text-[#F4F4F5]">
              <AnimatedNumber value={server.netDown} format={(v) => formatSpeed(v)} />
            </div>
          </div>

          <div className="rounded-lg border border-[#F0EEE9] dark:border-[#222226] bg-[#FAF9F7] dark:bg-[#111114] p-3.5">
            <div className="text-xs text-[#71717A] dark:text-[#A1A1AA]">Total Uploaded</div>
            <div className="mt-1.5 font-mono text-lg font-semibold tabular-nums text-[#171717] dark:text-[#F4F4F5]">
              {formatBytes(server.totalUp, 2)}
            </div>
          </div>

          <div className="rounded-lg border border-[#F0EEE9] dark:border-[#222226] bg-[#FAF9F7] dark:bg-[#111114] p-3.5">
            <div className="text-xs text-[#71717A] dark:text-[#A1A1AA]">Total Downloaded</div>
            <div className="mt-1.5 font-mono text-lg font-semibold tabular-nums text-[#171717] dark:text-[#F4F4F5]">
              {formatBytes(server.totalDown, 2)}
            </div>
          </div>
        </div>

        <div className="mt-4 border-t border-[#F0EEE9] dark:border-[#222226] pt-4">
          {server.traffic.hasLimit ? (
            <ResourceProgress
              label={`Monthly Bandwidth Quota (${formatTrafficLimitTypeLabel(server.traffic.limitType)})`}
              value={server.traffic.percent ?? 0}
              detail={`${formatBytes(server.traffic.usedBytes, 2)} / ${formatBytes(server.traffic.limitBytes, 1)}`}
              active={online}
            />
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-medium text-[#71717A] dark:text-[#A1A1AA]">
                Total Bandwidth Transferred
              </span>
              <span className="font-mono font-semibold tabular-nums text-[#171717] dark:text-[#F4F4F5]">
                {formatBytes(server.traffic.combinedTotal, 2)}{' '}
                <span className="font-normal text-[#71717A] dark:text-[#A1A1AA]">
                  · Unlimited quota
                </span>
              </span>
            </div>
          )}
        </div>

        {node.interfaces && node.interfaces.length > 0 && (
          <div className="mt-4 overflow-x-auto border-t border-[#F0EEE9] dark:border-[#222226] pt-4">
            <table className="w-full min-w-[460px] text-left text-xs">
              <thead>
                <tr className="text-[#71717A] dark:text-[#A1A1AA]">
                  <th className="pb-2 font-medium">Interface</th>
                  <th className="pb-2 font-medium">Link Speed</th>
                  <th className="pb-2 font-medium">Status</th>
                  <th className="pb-2 text-right font-medium">Total TX</th>
                  <th className="pb-2 text-right font-medium">Total RX</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0EEE9] dark:divide-[#222226] font-mono tabular-nums">
                {node.interfaces.map((iface) => (
                  <tr key={iface.name}>
                    <td className="py-2 font-semibold text-[#171717] dark:text-[#F4F4F5]">
                      {iface.name}
                    </td>
                    <td className="py-2 text-[#71717A] dark:text-[#A1A1AA]">
                      {iface.speed_mbps >= 1000
                        ? `${iface.speed_mbps / 1000} Gbps`
                        : `${iface.speed_mbps} Mbps`}
                    </td>
                    <td className="py-2 font-sans">
                      <StatusBadge
                        status={iface.status === 'up' ? 'online' : 'offline'}
                        label={iface.status === 'up' ? 'Link Up' : 'Link Down'}
                      />
                    </td>
                    <td className="py-2 text-right text-[#171717] dark:text-[#F4F4F5]">
                      {formatBytes(iface.tx_bytes, 2)}
                    </td>
                    <td className="py-2 text-right text-[#171717] dark:text-[#F4F4F5]">
                      {formatBytes(iface.rx_bytes, 2)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Historical Charts */}
      <section aria-label="Historical telemetry charts" className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <HardDrive className="h-4 w-4 text-[#71717A] dark:text-[#A1A1AA]" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-[#171717] dark:text-[#F4F4F5]">
              Historical Performance
            </h2>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          <MonitoringChart
            title="CPU Usage"
            subtitle={
              hasStealData
                ? 'Historical processor utilization & hypervisor CPU steal'
                : 'Historical processor utilization'
            }
            data={cpuData}
            series={cpuSeries}
            hours={rangeHours}
            theme={theme}
            yAxisUnit="%"
            yAxisDomain={[0, 100]}
            valueFormatter={(v) => `${v.toFixed(1)}%`}
            loading={loadingHistory}
            error={historyError}
            onRetry={() => void fetchHistory(rangeHours)}
          />

          <MonitoringChart
            title="Memory Usage"
            subtitle="Historical RAM allocation"
            data={memData}
            series={[{ dataKey: 'ram', label: 'Memory %', color: successColor }]}
            hours={rangeHours}
            theme={theme}
            yAxisUnit="%"
            yAxisDomain={[0, 100]}
            valueFormatter={(v) => `${v.toFixed(1)}%`}
            loading={loadingHistory}
            error={historyError}
            onRetry={() => void fetchHistory(rangeHours)}
          />

          <MonitoringChart
            title="Network Traffic"
            subtitle="Outbound and inbound transfer rates"
            data={netData}
            series={[
              { dataKey: 'upload', label: 'Upload', color: upColor },
              { dataKey: 'download', label: 'Download', color: downColor },
            ]}
            hours={rangeHours}
            theme={theme}
            yAxisUnit=" MB/s"
            valueFormatter={(v) => `${v.toFixed(2)} MB/s`}
            loading={loadingHistory}
            error={historyError}
            onRetry={() => void fetchHistory(rangeHours)}
          />

          <MonitoringChart
            title="Disk Usage"
            subtitle="Storage volume utilization over time"
            data={diskData}
            series={[{ dataKey: 'disk', label: 'Disk %', color: warningColor }]}
            hours={rangeHours}
            theme={theme}
            yAxisUnit="%"
            yAxisDomain={[0, 100]}
            valueFormatter={(v) => `${v.toFixed(1)}%`}
            loading={loadingHistory}
            error={historyError}
            onRetry={() => void fetchHistory(rangeHours)}
          />

          <MonitoringChart
            title="System Load"
            subtitle="1-minute kernel load average"
            data={loadData}
            series={[{ dataKey: 'load', label: 'Load 1m', color: primaryColor }]}
            hours={rangeHours}
            theme={theme}
            valueFormatter={(v) => v.toFixed(2)}
            loading={loadingHistory}
            error={historyError}
            onRetry={() => void fetchHistory(rangeHours)}
            className="xl:col-span-2"
          />
        </div>
      </section>

      {/* Configured Ping Latency & Packet Loss Section */}
      {showLatencyMonitor && (loadingPing || pingSummaries.length > 0 || pingError) && (
        <section
          aria-label="Latency and packet loss monitoring"
          className="space-y-4"
          data-testid="details-latency-section"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-[#71717A] dark:text-[#A1A1AA]" aria-hidden="true" />
              <h2 className="text-sm font-semibold text-[#171717] dark:text-[#F4F4F5]">
                Latency &amp; Packet Loss
              </h2>
            </div>
            {pingSummaries.length > 0 && (
              <span className="font-mono text-[11px] tabular-nums text-[#71717A] dark:text-[#A1A1AA]">
                {pingSummaries.length} configured{' '}
                {pingSummaries.length === 1 ? 'probe' : 'probes'}
                {rangeHours <= 0 ? ' · 1h window' : ''}
              </span>
            )}
          </div>

          {loadingPing && pingSummaries.length === 0 ? (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 3 }).map((_, i) => (
                <LoadingSkeleton key={i} className="h-36 rounded-xl" />
              ))}
            </div>
          ) : pingSummaries.length > 0 ? (
            <div
              className={cn(
                'grid grid-cols-1 gap-3 sm:grid-cols-2',
                pingSummaries.length === 2
                  ? 'lg:grid-cols-2'
                  : pingSummaries.length >= 4 && pingSummaries.length % 3 !== 0
                    ? 'lg:grid-cols-2 xl:grid-cols-4'
                    : 'lg:grid-cols-3'
              )}
            >
              {pingSummaries.map((probe, idx) => {
                const probeColor = pingPalette[idx % pingPalette.length];
                const tone = getLatencyTone(probe.latestMs, probe.lossPercent);
                const probeActive = online && probe.latestMs !== null;
                const jitterMs = computeProbeJitterMs(probe.recentValues);

                return (
                  <div
                    key={probe.taskId}
                    className="flex flex-col justify-between rounded-xl border border-[#E8E6E1] dark:border-[#27272A] bg-[#FFFFFF] dark:bg-[#151518] p-4 transition-colors hover:border-[#D4D2CC] dark:hover:border-[#3F3F46]"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <LatencyBeacon color={probeColor} active={probeActive} size="md" />
                          <span className="truncate text-xs font-semibold text-[#171717] dark:text-[#F4F4F5]">
                            {probe.name}
                          </span>
                        </div>
                        <div className="mt-0.5 truncate pl-4 font-mono text-[11px] text-[#71717A] dark:text-[#A1A1AA]">
                          {probe.type.toUpperCase()}
                          {probe.target ? ` · ${probe.target}` : ''}
                        </div>
                      </div>
                      {probe.latestMs !== null ? (
                        <AnimatedNumber
                          value={probe.latestMs}
                          format={(v) => formatLatencyMs(v)}
                          className={cn(
                            'shrink-0 font-mono text-sm font-semibold tabular-nums',
                            tone === 'danger'
                              ? 'text-[#DC2626] dark:text-[#EF4444]'
                              : tone === 'warning'
                                ? 'text-[#D97706] dark:text-[#F59E0B]'
                                : 'text-[#171717] dark:text-[#F4F4F5]'
                          )}
                        />
                      ) : (
                        <span className="shrink-0 font-mono text-sm font-semibold text-[#DC2626] dark:text-[#EF4444]">
                          Timeout
                        </span>
                      )}
                    </div>

                    {/* Animated RTT waveform & Min/Max spread meter */}
                    <div className="mt-3">
                      <LatencyProbeWave
                        values={probe.recentValues}
                        color={probeColor}
                        active={probeActive}
                        latestMs={probe.latestMs}
                        minMs={probe.minMs}
                        maxMs={probe.maxMs}
                      />
                    </div>

                    {/* Summary telemetry row */}
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-x-2 gap-y-1 border-t border-[#F0EEE9] dark:border-[#222226] pt-2.5 font-mono text-[11px] tabular-nums text-[#71717A] dark:text-[#A1A1AA]">
                      <div className="flex items-center gap-1.5">
                        <span>
                          Avg{' '}
                          {probe.avgMs !== null ? (
                            <AnimatedNumber value={probe.avgMs} format={(v) => formatLatencyMs(v)} />
                          ) : (
                            formatLatencyMs(null)
                          )}
                        </span>
                        {jitterMs !== null && (
                          <>
                            <span className="opacity-40">·</span>
                            <span>
                              Jitter{' '}
                              <AnimatedNumber value={jitterMs} format={(v) => `${v.toFixed(1)} ms`} />
                            </span>
                          </>
                        )}
                      </div>
                      <span
                        className={cn(
                          probe.lossPercent >= 5
                            ? 'font-medium text-[#DC2626] dark:text-[#EF4444]'
                            : probe.lossPercent > 0
                              ? 'font-medium text-[#D97706] dark:text-[#F59E0B]'
                              : ''
                        )}
                      >
                        <AnimatedNumber
                          value={probe.lossPercent}
                          format={(v) => `${v.toFixed(1)}% loss`}
                        />
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : null}

          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            <MonitoringChart
              title="Ping Latency"
              subtitle="Round-trip response time per configured probe (click legend to toggle)"
              data={latencyData}
              series={pingChartSeries}
              hours={effectivePingHours}
              theme={theme}
              yAxisUnit=" ms"
              valueFormatter={(v) => formatLatencyMs(v)}
              loading={loadingPing}
              error={pingError}
              animateOnChange={pingChartAnimate}
              onRetry={() => void fetchPingHistory(effectivePingHours)}
            />

            <MonitoringChart
              title="Packet Loss"
              subtitle="Drop ratio per interval across configured probes"
              data={lossData}
              series={pingChartSeries}
              hours={effectivePingHours}
              theme={theme}
              yAxisUnit="%"
              yAxisDomain={[0, 100]}
              valueFormatter={(v) => `${v.toFixed(1)}%`}
              loading={loadingPing}
              error={pingError}
              animateOnChange={pingChartAnimate}
              onRetry={() => void fetchPingHistory(effectivePingHours)}
            />
          </div>
        </section>
      )}
    </div>
  );
};

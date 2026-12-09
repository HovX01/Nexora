import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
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
  ServerOverviewItem,
  ThemeMode,
  TimeRangeHours,
} from '../types/komari';
import { cn } from '../utils/cn';
import {
  formatBillingCycleLabel,
  formatBytes,
  formatExpirationInfo,
  formatNodePriceDisplay,
  formatRelativeHeartbeat,
  formatSpeed,
  formatTrafficLimitTypeLabel,
  formatUptime,
  mergeHistoryWithLiveSamples,
} from '../utils/telemetry';
import { MonitoringChart } from '../components/charts/MonitoringChart';
import { TimeRangeSelector } from '../components/charts/TimeRangeSelector';
import { AnimatedNumber } from '../components/ui/AnimatedNumber';
import { Button } from '../components/ui/Button';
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
  onBack: () => void;
}

export const ServerDetailsPage: React.FC<ServerDetailsPageProps> = ({
  server,
  theme,
  showPrivateIp,
  showPrice,
  showTags,
  lastUpdated,
  supportedRanges,
  onBack,
}) => {
  const { node, online, live, parsedTags } = server;
  const [rangeHours, setRangeHours] = useState<TimeRangeHours>(24);
  const [records, setRecords] = useState<LoadHistoryRecord[]>([]);
  const [liveSamples, setLiveSamples] = useState<LoadHistoryRecord[]>([]);
  const [loadingHistory, setLoadingHistory] = useState<boolean>(true);
  const [historyError, setHistoryError] = useState<string | null>(null);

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

  useEffect(() => {
    void fetchHistory(rangeHours, false);
  }, [rangeHours, fetchHistory]);

  useEffect(() => {
    if (rangeHours <= 0) return;
    const refreshMs = rangeHours <= 1 ? 60 * 1000 : 180 * 1000;
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void fetchHistory(rangeHours, true);
      }
    }, refreshMs);
    return () => window.clearInterval(timer);
  }, [rangeHours, fetchHistory]);

  const effectiveRecords = useMemo(
    () => mergeHistoryWithLiveSamples(records, liveSamples, rangeHours),
    [records, liveSamples, rangeHours]
  );

  const cpuData = useMemo(
    () => effectiveRecords.map((r) => ({ time: r.time, cpu: r.cpu })),
    [effectiveRecords]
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

  const primaryColor = theme === 'dark' ? '#6366F1' : '#4F46E5';
  const successColor = theme === 'dark' ? '#22C55E' : '#16A34A';
  const warningColor = theme === 'dark' ? '#F59E0B' : '#D97706';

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
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#0F172A] dark:text-[#F1F5F9]">
                {node.name}
              </h1>
              <StatusBadge status={online ? 'online' : 'offline'} />
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#64748B] dark:text-[#94A3B8]">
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
              <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-mono text-[#64748B] dark:text-[#94A3B8]">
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
        <section className="lg:col-span-5 rounded-xl border border-[#E2E8F0] dark:border-[#263247] bg-[#FFFFFF] dark:bg-[#151E2D] p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
              System &amp; Plan Details
            </h2>
            <Server className="h-4 w-4 text-[#64748B] dark:text-[#94A3B8]" aria-hidden="true" />
          </div>

          <dl className="divide-y divide-[#E2E8F0] dark:divide-[#263247] text-xs">
            <div className="flex items-center justify-between gap-4 py-2.5">
              <dt className="text-[#64748B] dark:text-[#94A3B8]">Operating System</dt>
              <dd className="font-medium text-right text-[#0F172A] dark:text-[#F1F5F9]">
                {node.os}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4 py-2.5">
              <dt className="text-[#64748B] dark:text-[#94A3B8]">Kernel Version</dt>
              <dd className="font-mono text-right text-[#0F172A] dark:text-[#F1F5F9]">
                {node.kernel_version}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4 py-2.5">
              <dt className="text-[#64748B] dark:text-[#94A3B8]">Processor</dt>
              <dd className="text-right font-medium text-[#0F172A] dark:text-[#F1F5F9] truncate max-w-[220px]">
                {node.cpu_cores} vCPU · {node.cpu_name}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4 py-2.5">
              <dt className="text-[#64748B] dark:text-[#94A3B8]">Architecture / Virt</dt>
              <dd className="font-mono text-right text-[#0F172A] dark:text-[#F1F5F9]">
                {node.arch} · {node.virtualization}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4 py-2.5">
              <dt className="text-[#64748B] dark:text-[#94A3B8]">Uptime</dt>
              <dd className="font-mono tabular-nums text-right text-[#0F172A] dark:text-[#F1F5F9]">
                {formatUptime(server.uptime)}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4 py-2.5">
              <dt className="text-[#64748B] dark:text-[#94A3B8]">Location</dt>
              <dd className="inline-flex items-center gap-1 font-medium text-[#0F172A] dark:text-[#F1F5F9]">
                <Globe className="h-3.5 w-3.5 text-[#64748B]" aria-hidden="true" />
                {node.region}
              </dd>
            </div>
            {showPrice && (
              <>
                <div className="flex items-center justify-between gap-4 py-2.5">
                  <dt className="text-[#64748B] dark:text-[#94A3B8]">Plan Price</dt>
                  <dd className="font-mono font-semibold tabular-nums text-right text-[#0F172A] dark:text-[#F1F5F9]">
                    {priceInfo.main}
                    {priceInfo.cycle && (
                      <span
                        className={cn(
                          'font-normal text-[#64748B] dark:text-[#94A3B8]',
                          priceInfo.cycle.startsWith('/') ? 'ml-0.5' : 'ml-1.5'
                        )}
                      >
                        {priceInfo.cycle}
                      </span>
                    )}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-4 py-2.5">
                  <dt className="text-[#64748B] dark:text-[#94A3B8]">Billing Cycle</dt>
                  <dd className="text-right text-[#0F172A] dark:text-[#F1F5F9]">
                    {formatBillingCycleLabel(node.billing_cycle)}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-4 py-2.5">
                  <dt className="text-[#64748B] dark:text-[#94A3B8]">Renewal / Expiry</dt>
                  <dd
                    className={cn(
                      'font-mono tabular-nums text-right',
                      expInfo.tone === 'danger'
                        ? 'text-[#DC2626] dark:text-[#EF4444]'
                        : expInfo.tone === 'warning'
                          ? 'text-[#D97706] dark:text-[#F59E0B]'
                          : 'text-[#0F172A] dark:text-[#F1F5F9]'
                    )}
                  >
                    {expInfo.text}
                    {node.expired_at && (
                      <span className="ml-1.5 text-[#64748B] dark:text-[#94A3B8]">
                        ({new Date(node.expired_at).toLocaleDateString()})
                      </span>
                    )}
                  </dd>
                </div>
              </>
            )}
            {showPrivateIp && node.ipv4 && (
              <div className="flex items-center justify-between gap-4 py-2.5">
                <dt className="text-[#64748B] dark:text-[#94A3B8]">IPv4</dt>
                <dd className="font-mono tabular-nums text-right text-[#0F172A] dark:text-[#F1F5F9]">
                  {node.ipv4}
                </dd>
              </div>
            )}
          </dl>
        </section>

        {/* Live Resource Monitoring */}
        <section className="lg:col-span-7 rounded-xl border border-[#E2E8F0] dark:border-[#263247] bg-[#FFFFFF] dark:bg-[#151E2D] p-5 flex flex-col justify-between">
          <div>
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                Resource Utilization
              </h2>
              <Cpu className="h-4 w-4 text-[#4F46E5] dark:text-[#6366F1]" aria-hidden="true" />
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

          <div className="mt-5 grid grid-cols-3 gap-3 border-t border-[#E2E8F0] dark:border-[#263247] pt-4">
            <div>
              <div className="text-[11px] font-medium text-[#64748B] dark:text-[#94A3B8]">
                Load (1m / 5m / 15m)
              </div>
              <div className="mt-1 font-mono text-sm font-semibold tabular-nums text-[#0F172A] dark:text-[#F1F5F9]">
                {live
                  ? `${live.load.load1.toFixed(2)} / ${live.load.load5.toFixed(2)} / ${live.load.load15.toFixed(2)}`
                  : '0.00 / 0.00 / 0.00'}
              </div>
            </div>
            <div>
              <div className="text-[11px] font-medium text-[#64748B] dark:text-[#94A3B8]">
                Processes
              </div>
              <div className="mt-1 font-mono text-sm font-semibold tabular-nums text-[#0F172A] dark:text-[#F1F5F9]">
                {live?.process ?? 0}
              </div>
            </div>
            <div>
              <div className="text-[11px] font-medium text-[#64748B] dark:text-[#94A3B8]">
                TCP / UDP Sockets
              </div>
              <div className="mt-1 font-mono text-sm font-semibold tabular-nums text-[#0F172A] dark:text-[#F1F5F9]">
                {live ? `${live.connections.tcp} / ${live.connections.udp}` : '0 / 0'}
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Network Monitoring Section */}
      <section className="rounded-xl border border-[#E2E8F0] dark:border-[#263247] bg-[#FFFFFF] dark:bg-[#151E2D] p-5">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
            Network Telemetry &amp; Interfaces
          </h2>
          <Network className="h-4 w-4 text-[#4F46E5] dark:text-[#6366F1]" aria-hidden="true" />
        </div>

        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <div className="rounded-lg bg-[#F8FAFC] dark:bg-[#101725] p-3.5">
            <div className="flex items-center gap-1.5 text-xs text-[#64748B] dark:text-[#94A3B8]">
              <ArrowUp
                className={cn(
                  'h-3.5 w-3.5 text-[#4F46E5] dark:text-[#6366F1]',
                  online && server.netUp > 0 && 'nx-tx-active'
                )}
              />
              <span>Upload Speed</span>
            </div>
            <div className="mt-1.5 font-mono text-lg font-semibold tabular-nums text-[#0F172A] dark:text-[#F1F5F9]">
              <AnimatedNumber value={server.netUp} format={(v) => formatSpeed(v)} />
            </div>
          </div>

          <div className="rounded-lg bg-[#F8FAFC] dark:bg-[#101725] p-3.5">
            <div className="flex items-center gap-1.5 text-xs text-[#64748B] dark:text-[#94A3B8]">
              <ArrowDown
                className={cn(
                  'h-3.5 w-3.5 text-[#16A34A] dark:text-[#22C55E]',
                  online && server.netDown > 0 && 'nx-rx-active'
                )}
              />
              <span>Download Speed</span>
            </div>
            <div className="mt-1.5 font-mono text-lg font-semibold tabular-nums text-[#0F172A] dark:text-[#F1F5F9]">
              <AnimatedNumber value={server.netDown} format={(v) => formatSpeed(v)} />
            </div>
          </div>

          <div className="rounded-lg bg-[#F8FAFC] dark:bg-[#101725] p-3.5">
            <div className="text-xs text-[#64748B] dark:text-[#94A3B8]">Total Uploaded</div>
            <div className="mt-1.5 font-mono text-lg font-semibold tabular-nums text-[#0F172A] dark:text-[#F1F5F9]">
              {formatBytes(server.totalUp, 2)}
            </div>
          </div>

          <div className="rounded-lg bg-[#F8FAFC] dark:bg-[#101725] p-3.5">
            <div className="text-xs text-[#64748B] dark:text-[#94A3B8]">Total Downloaded</div>
            <div className="mt-1.5 font-mono text-lg font-semibold tabular-nums text-[#0F172A] dark:text-[#F1F5F9]">
              {formatBytes(server.totalDown, 2)}
            </div>
          </div>
        </div>

        <div className="mt-4 border-t border-[#E2E8F0] dark:border-[#263247] pt-4">
          {server.traffic.hasLimit ? (
            <ResourceProgress
              label={`Monthly Bandwidth Quota (${formatTrafficLimitTypeLabel(server.traffic.limitType)})`}
              value={server.traffic.percent ?? 0}
              detail={`${formatBytes(server.traffic.usedBytes, 2)} / ${formatBytes(server.traffic.limitBytes, 1)}`}
              active={online}
            />
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-medium text-[#64748B] dark:text-[#94A3B8]">
                Total Bandwidth Transferred
              </span>
              <span className="font-mono font-semibold tabular-nums text-[#0F172A] dark:text-[#F1F5F9]">
                {formatBytes(server.traffic.combinedTotal, 2)}{' '}
                <span className="font-normal text-[#64748B] dark:text-[#94A3B8]">
                  · Unlimited quota
                </span>
              </span>
            </div>
          )}
        </div>

        {node.interfaces && node.interfaces.length > 0 && (
          <div className="mt-4 overflow-x-auto border-t border-[#E2E8F0] dark:border-[#263247] pt-4">
            <table className="w-full min-w-[460px] text-left text-xs">
              <thead>
                <tr className="text-[#64748B] dark:text-[#94A3B8]">
                  <th className="pb-2 font-medium">Interface</th>
                  <th className="pb-2 font-medium">Link Speed</th>
                  <th className="pb-2 font-medium">Status</th>
                  <th className="pb-2 text-right font-medium">Total TX</th>
                  <th className="pb-2 text-right font-medium">Total RX</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#263247] font-mono tabular-nums">
                {node.interfaces.map((iface) => (
                  <tr key={iface.name}>
                    <td className="py-2 font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                      {iface.name}
                    </td>
                    <td className="py-2 text-[#64748B] dark:text-[#94A3B8]">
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
                    <td className="py-2 text-right text-[#0F172A] dark:text-[#F1F5F9]">
                      {formatBytes(iface.tx_bytes, 2)}
                    </td>
                    <td className="py-2 text-right text-[#0F172A] dark:text-[#F1F5F9]">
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
            <HardDrive className="h-4 w-4 text-[#64748B] dark:text-[#94A3B8]" aria-hidden="true" />
            <h2 className="text-base font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
              Historical Performance
            </h2>
          </div>
          <span className="font-mono text-xs text-[#64748B] dark:text-[#94A3B8]">
            Komari /api/records/load
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          <MonitoringChart
            title="CPU Usage"
            subtitle="Historical processor utilization"
            data={cpuData}
            series={[{ dataKey: 'cpu', label: 'CPU %', color: primaryColor }]}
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
              { dataKey: 'upload', label: 'Upload', color: primaryColor },
              { dataKey: 'download', label: 'Download', color: successColor },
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
    </div>
  );
};

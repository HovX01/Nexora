import React from 'react';
import { ArrowDown, ArrowUp } from 'lucide-react';
import type { NodeNetSample, ServerOverviewItem } from '../../types/komari';
import { cn } from '../../utils/cn';
import {
  extractCountryCode,
  formatBytes,
  formatExpirationInfo,
  formatNodePriceDisplay,
  formatShortCpuName,
  formatShortOsName,
  formatSpeed,
  formatTrafficLimitTypeLabel,
  formatUptime,
  getResourceSeverity,
} from '../../utils/telemetry';
import { AnimatedNumber } from '../ui/AnimatedNumber';
import { NetSparkline, TickMeter } from '../ui/ResourceVisuals';

interface ServerCardProps {
  item: ServerOverviewItem;
  netSamples?: NodeNetSample[];
  showPrivateIp?: boolean;
  showPrice?: boolean;
  showTags?: boolean;
  onSelect: (uuid: string) => void;
}

function getMetricTextTone(percent: number, active: boolean): string {
  if (!active) return 'text-[#A1A1AA] dark:text-[#71717A]';
  const severity = getResourceSeverity(percent);
  if (severity === 'danger') return 'text-[#DC2626] dark:text-[#EF4444]';
  if (severity === 'warning') return 'text-[#D97706] dark:text-[#F59E0B]';
  return 'text-[#171717] dark:text-[#F4F4F5]';
}

export const ServerCard: React.FC<ServerCardProps> = React.memo(
  ({ item, netSamples = [], showPrice = true, onSelect }) => {
    const { node, online, live } = item;
    const countryCode = extractCountryCode(node.region, node.country_code);
    const shortOs = formatShortOsName(node.os);
    const shortCpu = formatShortCpuName(node.cpu_name);
    const priceInfo = formatNodePriceDisplay(node.price, node.currency, node.billing_cycle);
    const expInfo = formatExpirationInfo(node.expired_at, node.auto_renewal);

    const memUsed = live?.ram.used ?? 0;
    const memTotal = live?.ram.total || node.mem_total;
    const diskUsed = live?.disk.used ?? 0;
    const diskTotal = live?.disk.total || node.disk_total;

    const trafficPct = item.traffic.hasLimit ? item.traffic.percent ?? 0 : 0;

    return (
      <button
        type="button"
        onClick={() => onSelect(node.uuid)}
        className="group flex w-full flex-col justify-between rounded-xl border border-[#E8E6E1] dark:border-[#27272A] bg-[#FFFFFF] dark:bg-[#151518] p-4 text-left transition-colors duration-150 hover:border-[#D4D2CC] dark:hover:border-[#3F3F46] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#18181B]/25 dark:focus-visible:ring-[#F4F4F5]/25"
      >
        <div className="w-full">
          {/* Header: Country Code + Server Name */}
          <div className="flex items-center gap-2">
            <span
              title={node.region}
              className="inline-flex h-5 min-w-6 items-center justify-center rounded bg-[#F1EFEA] dark:bg-[#232328] px-1.5 font-mono text-[10px] font-semibold tracking-wide text-[#52525B] dark:text-[#D4D4D8] shrink-0"
            >
              {countryCode}
            </span>
            <span className="truncate text-[14px] font-semibold tracking-tight text-[#171717] dark:text-[#F4F4F5] group-hover:underline decoration-[#A1A1AA]/60 underline-offset-4">
              {node.name}
            </span>
          </div>

          {/* Subheader: OS · Arch · Virt + Status/Uptime */}
          <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-[#71717A] dark:text-[#A1A1AA]">
            <span className="truncate" title={`${node.os} · ${node.arch} · ${node.virtualization}`}>
              {shortOs} · {node.arch} · {node.virtualization}
            </span>
            <span
              className={cn(
                'inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 font-mono text-[10px] tabular-nums shrink-0 whitespace-nowrap',
                online
                  ? 'border-[#E8E6E1] dark:border-[#27272A] bg-[#FAF9F7] dark:bg-[#1A1A1E] text-[#52525B] dark:text-[#D4D4D8]'
                  : 'border-[#DC2626]/25 dark:border-[#EF4444]/30 bg-[#DC2626]/5 dark:bg-[#EF4444]/10 text-[#DC2626] dark:text-[#EF4444]'
              )}
            >
              <span
                className={cn(
                  'h-1.5 w-1.5 rounded-full shrink-0',
                  online ? 'bg-[#16A34A] dark:bg-[#22C55E]' : 'bg-[#DC2626] dark:bg-[#EF4444]'
                )}
                aria-hidden="true"
              />
              <span>{online ? formatUptime(item.uptime) : 'Offline'}</span>
            </span>
          </div>

          {/* 2x2 Precision Metric Grid (CPU, RAM, Disk, Traffic) */}
          <div className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3.5">
            {/* CPU */}
            <div
              className="min-w-0 space-y-1.5"
              title={`${node.cpu_name} (${node.cpu_cores} cores) · Load ${item.load1.toFixed(2)}`}
            >
              <div className="flex items-baseline justify-between gap-1 text-[11px]">
                <span className="text-[#52525B] dark:text-[#A1A1AA] truncate">
                  CPU{' '}
                  <span className="text-[#A1A1AA] dark:text-[#71717A] font-mono tabular-nums">
                    {node.cpu_cores}c
                  </span>
                </span>
                <AnimatedNumber
                  value={item.cpuPercent}
                  format={(v) => `${Math.round(v)}%`}
                  className={cn(
                    'font-mono text-xs font-semibold shrink-0',
                    getMetricTextTone(item.cpuPercent, online)
                  )}
                />
              </div>
              <TickMeter value={item.cpuPercent} active={online} label="CPU utilization" />
              <div className="truncate font-mono text-[10px] tabular-nums text-[#71717A] dark:text-[#A1A1AA]">
                {shortCpu}
              </div>
            </div>

            {/* RAM */}
            <div className="min-w-0 space-y-1.5">
              <div className="flex items-baseline justify-between gap-1 text-[11px]">
                <span className="text-[#52525B] dark:text-[#A1A1AA]">RAM</span>
                <AnimatedNumber
                  value={item.memPercent}
                  format={(v) => `${Math.round(v)}%`}
                  className={cn(
                    'font-mono text-xs font-semibold shrink-0',
                    getMetricTextTone(item.memPercent, online)
                  )}
                />
              </div>
              <TickMeter value={item.memPercent} active={online} label="Memory utilization" />
              <div className="truncate font-mono text-[10px] tabular-nums text-[#71717A] dark:text-[#A1A1AA]">
                {formatBytes(memUsed, 1)} / {formatBytes(memTotal, 0)}
              </div>
            </div>

            {/* Disk */}
            <div className="min-w-0 space-y-1.5">
              <div className="flex items-baseline justify-between gap-1 text-[11px]">
                <span className="text-[#52525B] dark:text-[#A1A1AA]">Disk</span>
                <AnimatedNumber
                  value={item.diskPercent}
                  format={(v) => `${Math.round(v)}%`}
                  className={cn(
                    'font-mono text-xs font-semibold shrink-0',
                    getMetricTextTone(item.diskPercent, online)
                  )}
                />
              </div>
              <TickMeter value={item.diskPercent} active={online} label="Disk utilization" />
              <div className="truncate font-mono text-[10px] tabular-nums text-[#71717A] dark:text-[#A1A1AA]">
                {formatBytes(diskUsed, 0)} / {formatBytes(diskTotal, 0)}
              </div>
            </div>

            {/* Traffic / Bandwidth */}
            <div
              className="min-w-0 space-y-1.5"
              title={
                item.traffic.hasLimit
                  ? `Bandwidth (${formatTrafficLimitTypeLabel(item.traffic.limitType)}): ${formatBytes(item.traffic.usedBytes, 2)} / ${formatBytes(item.traffic.limitBytes, 1)} · ↑ ${formatBytes(item.totalUp, 2)} · ↓ ${formatBytes(item.totalDown, 2)}`
                  : `Total bandwidth: ↑ ${formatBytes(item.totalUp, 2)} · ↓ ${formatBytes(item.totalDown, 2)} (Unlimited)`
              }
            >
              <div className="flex items-baseline justify-between gap-1 text-[11px]">
                <span className="text-[#52525B] dark:text-[#A1A1AA]">Traffic</span>
                {item.traffic.hasLimit ? (
                  <span
                    className={cn(
                      'font-mono text-xs font-semibold tabular-nums shrink-0',
                      trafficPct >= 90
                        ? 'text-[#DC2626] dark:text-[#EF4444]'
                        : trafficPct >= 75
                          ? 'text-[#D97706] dark:text-[#F59E0B]'
                          : 'text-[#171717] dark:text-[#F4F4F5]'
                    )}
                  >
                    {Math.round(trafficPct)}%
                  </span>
                ) : (
                  <span className="font-mono text-[10px] text-[#71717A] dark:text-[#A1A1AA] shrink-0">
                    Unlim
                  </span>
                )}
              </div>
              <TickMeter
                value={item.traffic.hasLimit ? trafficPct : 0}
                active={online && item.traffic.hasLimit}
                label="Bandwidth quota usage"
              />
              <div className="truncate font-mono text-[10px] tabular-nums text-[#71717A] dark:text-[#A1A1AA]">
                {item.traffic.hasLimit
                  ? `${formatBytes(item.traffic.usedBytes, 1)} / ${formatBytes(item.traffic.limitBytes, 0)}`
                  : `${formatBytes(item.traffic.combinedTotal, 1)} used`}
              </div>
            </div>
          </div>
        </div>

        {/* Live Network Speed + Full-Width Live Waveform */}
        <div className="mt-4 w-full border-t border-[#F0EEE9] dark:border-[#222226] pt-3">
          <div className="flex items-center justify-between gap-3">
            <div className="shrink-0 space-y-1 font-mono text-[11px] tabular-nums whitespace-nowrap">
              <div className="flex items-center gap-1.5 whitespace-nowrap text-[#171717] dark:text-[#F4F4F5]">
                <ArrowUp
                  className="h-3 w-3 shrink-0 text-[#EA580C] dark:text-[#F97316]"
                  aria-hidden="true"
                />
                <AnimatedNumber
                  value={item.netUp}
                  format={(v) => formatSpeed(v)}
                  className="font-medium whitespace-nowrap"
                />
              </div>
              <div className="flex items-center gap-1.5 whitespace-nowrap text-[#52525B] dark:text-[#A1A1AA]">
                <ArrowDown
                  className="h-3 w-3 shrink-0 text-[#2563EB] dark:text-[#3B82F6]"
                  aria-hidden="true"
                />
                <AnimatedNumber
                  value={item.netDown}
                  format={(v) => formatSpeed(v)}
                  className="whitespace-nowrap"
                />
              </div>
            </div>

            <div className="min-w-[68px] flex-1">
              <NetSparkline
                samples={netSamples}
                width={176}
                height={38}
                responsive
                showLiveDot={online}
              />
            </div>
          </div>

          {/* Quiet Billing & Expiry Footer */}
          {showPrice && (
            <div className="mt-3 flex items-center justify-between gap-2 border-t border-[#F0EEE9] dark:border-[#222226] pt-2.5 font-mono text-[11px] tabular-nums">
              <span className="text-[#71717A] dark:text-[#A1A1AA]">
                <span className="font-medium text-[#52525B] dark:text-[#D4D4D8]">
                  {priceInfo.main}
                </span>
                {priceInfo.cycle && (
                  <span className={priceInfo.cycle.startsWith('/') ? 'ml-0.5' : 'ml-1'}>
                    {priceInfo.cycle}
                  </span>
                )}
              </span>
              <span
                className={cn(
                  expInfo.tone === 'danger'
                    ? 'text-[#DC2626] dark:text-[#EF4444]'
                    : expInfo.tone === 'warning'
                      ? 'text-[#D97706] dark:text-[#F59E0B]'
                      : 'text-[#71717A] dark:text-[#A1A1AA]'
                )}
              >
                {expInfo.text}
              </span>
            </div>
          )}
        </div>
      </button>
    );
  }
);
ServerCard.displayName = 'ServerCard';

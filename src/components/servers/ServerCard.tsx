import React from 'react';
import {
  ArrowDown,
  ArrowLeftRight,
  ArrowUp,
  ChevronRight,
  Globe,
  HardDrive,
  MemoryStick,
  Tag,
} from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import type { ServerOverviewItem } from '../../types/komari';
import { cn } from '../../utils/cn';
import {
  formatBytes,
  formatExpirationInfo,
  formatNodePriceDisplay,
  formatPercent,
  formatRelativeHeartbeat,
  formatShortCpuName,
  formatSpeed,
  formatTrafficLimitTypeLabel,
  formatUptime,
  getResourceSeverity,
} from '../../utils/telemetry';
import { AnimatedNumber } from '../ui/AnimatedNumber';
import {
  MiniCpuRing,
  NetworkRatioBar,
  PrecisionDiskMeter,
  SegmentedMemoryMeter,
} from '../ui/ResourceVisuals';
import { StatusBadge } from '../ui/StatusBadge';

interface ServerCardProps {
  item: ServerOverviewItem;
  showPrivateIp?: boolean;
  showPrice?: boolean;
  showTags?: boolean;
  onSelect: (uuid: string) => void;
}

function getValueToneClass(percent: number, active: boolean): string {
  if (!active) return 'text-[#64748B] dark:text-[#94A3B8]';
  const severity = getResourceSeverity(percent);
  if (severity === 'danger') return 'text-[#DC2626] dark:text-[#EF4444]';
  if (severity === 'warning') return 'text-[#D97706] dark:text-[#F59E0B]';
  return 'text-[#0F172A] dark:text-[#F1F5F9]';
}

export const ServerCard: React.FC<ServerCardProps> = React.memo(
  ({ item, showPrivateIp = false, showPrice = true, showTags = true, onSelect }) => {
    const prefersReducedMotion = useReducedMotion();
    const { node, online, live, parsedTags } = item;
    const priceInfo = formatNodePriceDisplay(
      node.price,
      node.currency,
      node.billing_cycle
    );
    const expInfo = formatExpirationInfo(node.expired_at, node.auto_renewal);
    const shortCpu = formatShortCpuName(node.cpu_name);
    const memUsed = live?.ram.used ?? 0;
    const memTotal = live?.ram.total || node.mem_total;
    const diskUsed = live?.disk.used ?? 0;
    const diskTotal = live?.disk.total || node.disk_total;

    return (
      <motion.button
        type="button"
        onClick={() => onSelect(node.uuid)}
        initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        whileHover={prefersReducedMotion ? undefined : { y: -2 }}
        transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
        className="group flex w-full flex-col justify-between rounded-xl border border-[#E2E8F0] dark:border-[#263247] bg-[#FFFFFF] dark:bg-[#151E2D] p-4 text-left transition-colors hover:border-[#4F46E5]/50 dark:hover:border-[#6366F1]/50 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5] dark:focus-visible:ring-[#6366F1]"
      >
        <div className="w-full">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="truncate text-sm font-semibold text-[#0F172A] dark:text-[#F1F5F9] group-hover:text-[#4F46E5] dark:group-hover:text-[#818CF8] transition-colors">
                  {node.name}
                </span>
                <ChevronRight
                  className="h-3.5 w-3.5 shrink-0 text-[#94A3B8] opacity-0 group-hover:opacity-100 transition-opacity"
                  aria-hidden="true"
                />
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-[#64748B] dark:text-[#94A3B8]">
                <span className="inline-flex items-center gap-1">
                  <Globe className="h-3 w-3 shrink-0" aria-hidden="true" />
                  {node.region}
                </span>
                <span aria-hidden="true">·</span>
                <span className="truncate">{node.os}</span>
                {showPrivateIp && node.ipv4 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{node.ipv4}</span>
                  </>
                )}
              </div>
            </div>
            <StatusBadge status={online ? 'online' : 'offline'} />
          </div>

          {showTags && parsedTags.length > 0 && (
            <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
              <Tag
                className="h-3 w-3 shrink-0 text-[#64748B] dark:text-[#94A3B8] opacity-65"
                aria-hidden="true"
              />
              {parsedTags.map((tag) => (
                <span
                  key={tag}
                  className="rounded border border-[#E2E8F0] dark:border-[#263247] bg-[#F8FAFC] dark:bg-[#101725] px-1.5 py-0.5 font-mono text-[10px] leading-none text-[#64748B] dark:text-[#94A3B8]"
                >
                  #{tag}
                </span>
              ))}
            </div>
          )}

          {/* CPU Radial Ring + Processor Model */}
          <div className="mt-3.5 flex items-center gap-3 rounded-lg border border-[#E2E8F0] dark:border-[#263247] bg-[#F8FAFC] dark:bg-[#101725] px-3 py-2.5">
            <MiniCpuRing value={item.cpuPercent} active={online} size={38} />
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline justify-between gap-2">
                <span
                  title={node.cpu_name}
                  className="truncate text-xs font-medium text-[#0F172A] dark:text-[#F1F5F9]"
                >
                  {shortCpu}
                </span>
                <AnimatedNumber
                  value={item.cpuPercent}
                  format={(v) => formatPercent(v)}
                  className={cn(
                    'font-mono text-xs font-semibold shrink-0',
                    getValueToneClass(item.cpuPercent, online)
                  )}
                />
              </div>
              <div className="mt-0.5 font-mono text-[11px] tabular-nums text-[#64748B] dark:text-[#94A3B8]">
                {node.cpu_cores} vCPU · Load {item.load1.toFixed(2)}
              </div>
            </div>
          </div>

          {/* Segmented Memory & Precision Disk */}
          <div className="mt-3 space-y-3">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="inline-flex items-center gap-1.5 font-medium text-[#64748B] dark:text-[#94A3B8]">
                  <MemoryStick className="h-3.5 w-3.5 shrink-0 opacity-75" aria-hidden="true" />
                  <span>Memory</span>
                </span>
                <span className="flex items-baseline gap-2 font-mono tabular-nums">
                  <span className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                    {formatBytes(memUsed, 1)} / {formatBytes(memTotal, 0)}
                  </span>
                  <AnimatedNumber
                    value={item.memPercent}
                    format={(v) => formatPercent(v)}
                    className={cn(
                      'font-semibold',
                      getValueToneClass(item.memPercent, online)
                    )}
                  />
                </span>
              </div>
              <SegmentedMemoryMeter value={item.memPercent} active={online} />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="inline-flex items-center gap-1.5 font-medium text-[#64748B] dark:text-[#94A3B8]">
                  <HardDrive className="h-3.5 w-3.5 shrink-0 opacity-75" aria-hidden="true" />
                  <span>Disk</span>
                </span>
                <span className="flex items-baseline gap-2 font-mono tabular-nums">
                  <span className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                    {formatBytes(diskUsed, 0)} / {formatBytes(diskTotal, 0)}
                  </span>
                  <AnimatedNumber
                    value={item.diskPercent}
                    format={(v) => formatPercent(v)}
                    className={cn(
                      'font-semibold',
                      getValueToneClass(item.diskPercent, online)
                    )}
                  />
                </span>
              </div>
              <PrecisionDiskMeter value={item.diskPercent} active={online} />
            </div>

            {/* Bandwidth Total & Quota Usage */}
            <div
              className="space-y-1.5"
              title={
                item.traffic.hasLimit
                  ? `Bandwidth (${formatTrafficLimitTypeLabel(item.traffic.limitType)}): ${formatBytes(item.traffic.usedBytes, 2)} / ${formatBytes(item.traffic.limitBytes, 1)} · ↑ ${formatBytes(item.totalUp, 2)} · ↓ ${formatBytes(item.totalDown, 2)}`
                  : `Total transferred: ↑ ${formatBytes(item.totalUp, 2)} · ↓ ${formatBytes(item.totalDown, 2)} (Unlimited)`
              }
            >
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="inline-flex items-center gap-1.5 font-medium text-[#64748B] dark:text-[#94A3B8]">
                  <ArrowLeftRight className="h-3.5 w-3.5 shrink-0 opacity-75" aria-hidden="true" />
                  <span>Bandwidth</span>
                </span>
                {item.traffic.hasLimit ? (
                  <span className="flex items-baseline gap-2 font-mono tabular-nums">
                    <span className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                      {formatBytes(item.traffic.usedBytes, 1)} / {formatBytes(item.traffic.limitBytes, 0)}
                    </span>
                    <span
                      className={cn(
                        'font-semibold',
                        (item.traffic.percent ?? 0) >= 90
                          ? 'text-[#DC2626] dark:text-[#EF4444]'
                          : (item.traffic.percent ?? 0) >= 75
                            ? 'text-[#D97706] dark:text-[#F59E0B]'
                            : 'text-[#0F172A] dark:text-[#F1F5F9]'
                      )}
                    >
                      {formatPercent(item.traffic.percent ?? 0)}
                    </span>
                  </span>
                ) : (
                  <span className="flex items-baseline gap-2 font-mono tabular-nums">
                    <span className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                      ↑{formatBytes(item.totalUp, 1)} · ↓{formatBytes(item.totalDown, 1)}
                    </span>
                    <span className="font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                      {formatBytes(item.traffic.combinedTotal, 1)}
                    </span>
                  </span>
                )}
              </div>
              {item.traffic.hasLimit && (
                <div
                  role="progressbar"
                  aria-label="Bandwidth quota usage"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={Math.round(item.traffic.percent ?? 0)}
                  className="h-1.5 w-full overflow-hidden rounded-full bg-[#E2E8F0] dark:bg-[#1E293B]"
                >
                  <div
                    className={cn(
                      'h-full rounded-full transition-all duration-300',
                      (item.traffic.percent ?? 0) >= 90
                        ? 'bg-[#DC2626] dark:bg-[#EF4444]'
                        : (item.traffic.percent ?? 0) >= 75
                          ? 'bg-[#D97706] dark:bg-[#F59E0B]'
                          : 'bg-[#4F46E5] dark:bg-[#6366F1]'
                    )}
                    style={{ width: `${Math.min(100, item.traffic.percent ?? 0)}%` }}
                  />
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="mt-4 w-full space-y-2 border-t border-[#E2E8F0] dark:border-[#263247] pt-3 text-xs text-[#64748B] dark:text-[#94A3B8]">
          {showPrice && (
            <div className="flex items-center justify-between gap-2 font-mono tabular-nums">
              <span className="font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                {priceInfo.main}
                {priceInfo.cycle && (
                  <span
                    className={cn(
                      'font-normal text-[11px] text-[#64748B] dark:text-[#94A3B8]',
                      priceInfo.cycle.startsWith('/') ? 'ml-0.5' : 'ml-1.5'
                    )}
                  >
                    {priceInfo.cycle}
                  </span>
                )}
              </span>
              <span
                className={cn(
                  'text-[11px]',
                  expInfo.tone === 'danger'
                    ? 'text-[#DC2626] dark:text-[#EF4444]'
                    : expInfo.tone === 'warning'
                      ? 'text-[#D97706] dark:text-[#F59E0B]'
                      : 'text-[#64748B] dark:text-[#94A3B8]'
                )}
              >
                {expInfo.text}
              </span>
            </div>
          )}

          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-3 font-mono tabular-nums">
                <span className="inline-flex items-center gap-1">
                  <ArrowUp
                    className={cn(
                      'h-3 w-3 text-[#4F46E5] dark:text-[#6366F1]',
                      online && item.netUp > 0 && 'nx-tx-active'
                    )}
                    aria-hidden="true"
                  />
                  <AnimatedNumber value={item.netUp} format={(v) => formatSpeed(v)} />
                </span>
                <span className="inline-flex items-center gap-1">
                  <ArrowDown
                    className={cn(
                      'h-3 w-3 text-[#16A34A] dark:text-[#22C55E]',
                      online && item.netDown > 0 && 'nx-rx-active'
                    )}
                    aria-hidden="true"
                  />
                  <AnimatedNumber value={item.netDown} format={(v) => formatSpeed(v)} />
                </span>
              </div>
              <div className="flex items-center gap-1.5 font-mono text-[11px] tabular-nums">
                <span>{formatUptime(item.uptime)}</span>
                <span aria-hidden="true">·</span>
                <span>{formatRelativeHeartbeat(item.lastHeartbeat)}</span>
              </div>
            </div>
            <NetworkRatioBar up={item.netUp} down={item.netDown} active={online} />
          </div>
        </div>
      </motion.button>
    );
  }
);
ServerCard.displayName = 'ServerCard';

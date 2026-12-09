import React from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronRight,
  HardDrive,
  MemoryStick,
  Tag,
} from 'lucide-react';
import type {
  ServerOverviewItem,
  ServerSortField,
  SortDirection,
} from '../../types/komari';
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

interface ServerTableProps {
  servers: ServerOverviewItem[];
  showPrivateIp?: boolean;
  showPrice?: boolean;
  showTags?: boolean;
  sortBy: ServerSortField;
  sortDir: SortDirection;
  onSort: (field: ServerSortField) => void;
  onSelect: (uuid: string) => void;
  onSelectTag?: (tag: string) => void;
}

function getValueToneClass(percent: number, active: boolean): string {
  if (!active) return 'text-[#64748B] dark:text-[#94A3B8]';
  const severity = getResourceSeverity(percent);
  if (severity === 'danger') return 'text-[#DC2626] dark:text-[#EF4444]';
  if (severity === 'warning') return 'text-[#D97706] dark:text-[#F59E0B]';
  return 'text-[#0F172A] dark:text-[#F1F5F9]';
}

export const ServerTable: React.FC<ServerTableProps> = React.memo(
  ({
    servers,
    showPrivateIp = false,
    showPrice = true,
    showTags = true,
    sortBy,
    sortDir,
    onSort,
    onSelect,
    onSelectTag,
  }) => {
    const renderSortHeader = (
      field: ServerSortField,
      label: string,
      align: 'left' | 'right' = 'left'
    ) => {
      const active = sortBy === field;
      return (
        <button
          type="button"
          onClick={() => onSort(field)}
          className={cn(
            'inline-flex items-center gap-1 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap',
            align === 'right' && 'justify-end ml-auto',
            active
              ? 'text-[#0F172A] dark:text-[#F1F5F9]'
              : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F1F5F9]'
          )}
        >
          <span>{label}</span>
          <ArrowUpDown
            className={cn(
              'h-3 w-3 shrink-0',
              active ? 'text-[#4F46E5] dark:text-[#6366F1]' : 'opacity-50'
            )}
            aria-hidden="true"
          />
          {active && (
            <span className="sr-only">
              {sortDir === 'asc' ? 'sorted ascending' : 'sorted descending'}
            </span>
          )}
        </button>
      );
    };

    return (
      <div className="overflow-x-auto rounded-xl border border-[#E2E8F0] dark:border-[#263247] bg-[#FFFFFF] dark:bg-[#151E2D]">
        <table className="w-full min-w-[1120px] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-[#E2E8F0] dark:border-[#263247] bg-[#F8FAFC] dark:bg-[#101725]/60">
              <th scope="col" className="px-4 py-3 font-medium w-[25%]">
                {renderSortHeader('name', 'Server & Tags')}
              </th>
              <th scope="col" className="px-3 py-3 w-[18%]">
                {renderSortHeader('cpu', 'CPU & Model')}
              </th>
              <th scope="col" className="px-3 py-3 w-[12%]">
                {renderSortHeader('memory', 'Memory')}
              </th>
              <th scope="col" className="px-3 py-3 w-[12%]">
                {renderSortHeader('disk', 'Disk')}
              </th>
              <th scope="col" className="px-3 py-3 w-[15%]">
                {renderSortHeader('network', 'Network & Traffic')}
              </th>
              {showPrice && (
                <th scope="col" className="px-3 py-3 text-right w-[9.5%]">
                  {renderSortHeader('price', 'Price', 'right')}
                </th>
              )}
              <th scope="col" className="px-4 py-3 text-right w-[8.5%]">
                {renderSortHeader('uptime', 'Uptime', 'right')}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#263247]">
            {servers.map((item) => {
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
                <tr
                  key={node.uuid}
                  onClick={() => onSelect(node.uuid)}
                  className="group cursor-pointer transition-colors hover:bg-[#F8FAFC] dark:hover:bg-[#1B2638]/70"
                >
                  {/* Server, Status, OS & Tags */}
                  <td className="px-4 py-3.5 align-middle">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelect(node.uuid);
                          }}
                          className="flex items-center gap-1 text-left font-semibold text-[#0F172A] dark:text-[#F1F5F9] group-hover:text-[#4F46E5] dark:group-hover:text-[#818CF8] transition-colors cursor-pointer focus-visible:outline-none focus-visible:underline min-w-0"
                        >
                          <span className="truncate">{node.name}</span>
                          <ChevronRight
                            className="h-3.5 w-3.5 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity"
                            aria-hidden="true"
                          />
                        </button>
                        <StatusBadge status={online ? 'online' : 'offline'} />
                      </div>

                      <div className="mt-0.5 flex items-center gap-1.5 text-xs text-[#64748B] dark:text-[#94A3B8] min-w-0 whitespace-nowrap">
                        <span className="shrink-0">{node.region}</span>
                        <span aria-hidden="true" className="shrink-0">·</span>
                        <span className="truncate" title={node.os}>{node.os}</span>
                        <span aria-hidden="true" className="shrink-0">·</span>
                        <span className="truncate shrink-0 max-w-[120px]" title={node.group}>{node.group}</span>
                        {showPrivateIp && node.ipv4 && (
                          <>
                            <span aria-hidden="true" className="shrink-0">·</span>
                            <span className="font-mono tabular-nums shrink-0">{node.ipv4}</span>
                          </>
                        )}
                      </div>

                      {showTags && parsedTags.length > 0 && (
                        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                          <Tag
                            className="h-3 w-3 shrink-0 text-[#64748B] dark:text-[#94A3B8] opacity-65"
                            aria-hidden="true"
                          />
                          {parsedTags.map((tag) =>
                            onSelectTag ? (
                              <button
                                key={tag}
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onSelectTag(tag);
                                }}
                                title={`Filter by tag: ${tag}`}
                                className="rounded border border-[#E2E8F0] dark:border-[#263247] bg-[#F8FAFC] dark:bg-[#101725] px-1.5 py-0.5 font-mono text-[10px] leading-none text-[#64748B] dark:text-[#94A3B8] hover:border-[#4F46E5]/50 dark:hover:border-[#6366F1]/50 hover:text-[#4F46E5] dark:hover:text-[#818CF8] transition-colors cursor-pointer"
                              >
                                #{tag}
                              </button>
                            ) : (
                              <span
                                key={tag}
                                className="rounded border border-[#E2E8F0] dark:border-[#263247] bg-[#F8FAFC] dark:bg-[#101725] px-1.5 py-0.5 font-mono text-[10px] leading-none text-[#64748B] dark:text-[#94A3B8]"
                              >
                                #{tag}
                              </span>
                            )
                          )}
                        </div>
                      )}
                    </div>
                  </td>

                  {/* CPU Radial Ring + Model Name + Core/Load */}
                  <td className="px-3 py-3.5 align-middle">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <MiniCpuRing value={item.cpuPercent} active={online} />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-baseline gap-2">
                          <AnimatedNumber
                            value={item.cpuPercent}
                            format={(v) => formatPercent(v)}
                            className={cn(
                              'font-mono text-xs font-semibold',
                              getValueToneClass(item.cpuPercent, online)
                            )}
                          />
                          <span className="font-mono text-[11px] tabular-nums text-[#64748B] dark:text-[#94A3B8]">
                            {node.cpu_cores}c · L {item.load1.toFixed(2)}
                          </span>
                        </div>
                        <div
                          title={node.cpu_name}
                          className="mt-0.5 truncate text-[11px] font-medium text-[#64748B] dark:text-[#94A3B8]"
                        >
                          {shortCpu}
                        </div>
                      </div>
                    </div>
                  </td>

                  {/* Memory Segmented Block Meter + Exact GB */}
                  <td className="px-3 py-3.5 align-middle">
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="inline-flex items-center gap-1 text-[#64748B] dark:text-[#94A3B8]">
                          <MemoryStick className="h-3 w-3 shrink-0 opacity-75" aria-hidden="true" />
                          <AnimatedNumber
                            value={item.memPercent}
                            format={(v) => formatPercent(v)}
                            className={cn(
                              'font-mono font-semibold',
                              getValueToneClass(item.memPercent, online)
                            )}
                          />
                        </span>
                      </div>
                      <SegmentedMemoryMeter value={item.memPercent} active={online} />
                      <div className="font-mono text-[10px] tabular-nums text-[#64748B] dark:text-[#94A3B8] whitespace-nowrap">
                        {formatBytes(memUsed, 1)} / {formatBytes(memTotal, 0)}
                      </div>
                    </div>
                  </td>

                  {/* Precision Notched Disk Meter + Exact GB/TB */}
                  <td className="px-3 py-3.5 align-middle">
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="inline-flex items-center gap-1 text-[#64748B] dark:text-[#94A3B8]">
                          <HardDrive className="h-3 w-3 shrink-0 opacity-75" aria-hidden="true" />
                          <AnimatedNumber
                            value={item.diskPercent}
                            format={(v) => formatPercent(v)}
                            className={cn(
                              'font-mono font-semibold',
                              getValueToneClass(item.diskPercent, online)
                            )}
                          />
                        </span>
                      </div>
                      <PrecisionDiskMeter value={item.diskPercent} active={online} />
                      <div className="font-mono text-[10px] tabular-nums text-[#64748B] dark:text-[#94A3B8] whitespace-nowrap">
                        {formatBytes(diskUsed, 0)} / {formatBytes(diskTotal, 0)}
                      </div>
                    </div>
                  </td>

                  {/* Live Animated Network TX/RX + Bandwidth Quota / Total Usage */}
                  <td className="px-3 py-3.5 align-middle font-mono text-xs tabular-nums text-[#0F172A] dark:text-[#F1F5F9] whitespace-nowrap">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1">
                        <ArrowUp
                          className={cn(
                            'h-3 w-3 shrink-0 text-[#4F46E5] dark:text-[#6366F1]',
                            online && item.netUp > 0 && 'nx-tx-active'
                          )}
                          aria-hidden="true"
                        />
                        <AnimatedNumber value={item.netUp} format={(v) => formatSpeed(v)} />
                      </span>
                      <span className="inline-flex items-center gap-1 text-[#64748B] dark:text-[#94A3B8]">
                        <ArrowDown
                          className={cn(
                            'h-3 w-3 shrink-0 text-[#16A34A] dark:text-[#22C55E]',
                            online && item.netDown > 0 && 'nx-rx-active'
                          )}
                          aria-hidden="true"
                        />
                        <AnimatedNumber value={item.netDown} format={(v) => formatSpeed(v)} />
                      </span>
                    </div>
                    <NetworkRatioBar up={item.netUp} down={item.netDown} active={online} />

                    {item.traffic.hasLimit ? (
                      <div
                        className="mt-1.5 space-y-1"
                        title={`Bandwidth (${formatTrafficLimitTypeLabel(item.traffic.limitType)}): ${formatBytes(item.traffic.usedBytes, 2)} / ${formatBytes(item.traffic.limitBytes, 1)} (${formatPercent(item.traffic.percent ?? 0)}) · ↑ ${formatBytes(item.totalUp, 2)} · ↓ ${formatBytes(item.totalDown, 2)}`}
                      >
                        <div className="flex items-center justify-between gap-2 text-[10px]">
                          <span className="text-[#64748B] dark:text-[#94A3B8]">
                            {formatBytes(item.traffic.usedBytes, 1)} / {formatBytes(item.traffic.limitBytes, 0)}
                          </span>
                          <span
                            className={cn(
                              'font-semibold',
                              (item.traffic.percent ?? 0) >= 90
                                ? 'text-[#DC2626] dark:text-[#EF4444]'
                                : (item.traffic.percent ?? 0) >= 75
                                  ? 'text-[#D97706] dark:text-[#F59E0B]'
                                  : 'text-[#64748B] dark:text-[#94A3B8]'
                            )}
                          >
                            {Math.round(item.traffic.percent ?? 0)}%
                          </span>
                        </div>
                        <div
                          role="progressbar"
                          aria-label="Bandwidth quota usage"
                          aria-valuemin={0}
                          aria-valuemax={100}
                          aria-valuenow={Math.round(item.traffic.percent ?? 0)}
                          className="h-1 w-full overflow-hidden rounded-full bg-[#E2E8F0] dark:bg-[#1E293B]"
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
                      </div>
                    ) : (
                      <div
                        className="mt-1.5 flex items-center justify-between gap-2 text-[10px] text-[#64748B] dark:text-[#94A3B8]"
                        title={`Total transferred: ↑ ${formatBytes(item.totalUp, 2)} · ↓ ${formatBytes(item.totalDown, 2)} (Unlimited quota)`}
                      >
                        <span>{formatBytes(item.traffic.combinedTotal, 1)} used</span>
                        <span className="opacity-75">Unlimited</span>
                      </div>
                    )}
                  </td>

                  {/* Per-VPS Price & Renewal */}
                  {showPrice && (
                    <td className="px-3 py-3.5 text-right align-middle font-mono text-xs tabular-nums whitespace-nowrap">
                      <div className="font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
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
                      </div>
                      <div
                        className={cn(
                          'mt-0.5 text-[11px]',
                          expInfo.tone === 'danger'
                            ? 'text-[#DC2626] dark:text-[#EF4444]'
                            : expInfo.tone === 'warning'
                              ? 'text-[#D97706] dark:text-[#F59E0B]'
                              : 'text-[#64748B] dark:text-[#94A3B8]'
                        )}
                      >
                        {expInfo.text}
                      </div>
                    </td>
                  )}

                  {/* Uptime & Heartbeat */}
                  <td className="px-4 py-3.5 text-right align-middle font-mono text-xs tabular-nums whitespace-nowrap">
                    <div className="font-medium text-[#0F172A] dark:text-[#F1F5F9]">
                      {formatUptime(item.uptime)}
                    </div>
                    <div className="mt-0.5 text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                      {formatRelativeHeartbeat(item.lastHeartbeat)}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    );
  }
);
ServerTable.displayName = 'ServerTable';

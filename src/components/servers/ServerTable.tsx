import React from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronRight } from 'lucide-react';
import type {
  ServerOverviewItem,
  ServerSortField,
  SortDirection,
} from '../../types/komari';
import { cn } from '../../utils/cn';
import {
  extractCountryCode,
  formatBytes,
  formatExpirationInfo,
  formatNodePriceDisplay,
  formatPercent,
  formatRelativeHeartbeat,
  formatShortCpuName,
  formatShortOsName,
  formatSpeed,
  formatTrafficLimitTypeLabel,
  formatUptime,
  getResourceSeverity,
} from '../../utils/telemetry';
import { AnimatedNumber } from '../ui/AnimatedNumber';
import { NetworkRatioBar, TickMeter } from '../ui/ResourceVisuals';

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
  if (!active) return 'text-[#A1A1AA] dark:text-[#71717A]';
  const severity = getResourceSeverity(percent);
  if (severity === 'danger') return 'text-[#DC2626] dark:text-[#EF4444]';
  if (severity === 'warning') return 'text-[#D97706] dark:text-[#F59E0B]';
  return 'text-[#171717] dark:text-[#F4F4F5]';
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
              ? 'text-[#171717] dark:text-[#F4F4F5]'
              : 'text-[#71717A] dark:text-[#A1A1AA] hover:text-[#171717] dark:hover:text-[#F4F4F5]'
          )}
        >
          <span>{label}</span>
          <ArrowUpDown
            className={cn(
              'h-3 w-3 shrink-0',
              active ? 'text-[#171717] dark:text-[#F4F4F5]' : 'opacity-45'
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
      <div className="overflow-x-auto rounded-xl border border-[#E8E6E1] dark:border-[#27272A] bg-[#FFFFFF] dark:bg-[#151518]">
        <table className="w-full min-w-[1120px] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-[#E8E6E1] dark:border-[#27272A] bg-[#FAF9F7] dark:bg-[#121215]">
              <th scope="col" className="px-4 py-3 font-medium w-[24%]">
                {renderSortHeader('name', 'Server')}
              </th>
              <th scope="col" className="px-3 py-3 w-[17%]">
                {renderSortHeader('cpu', 'CPU')}
              </th>
              <th scope="col" className="px-3 py-3 w-[12%]">
                {renderSortHeader('memory', 'RAM')}
              </th>
              <th scope="col" className="px-3 py-3 w-[12%]">
                {renderSortHeader('disk', 'Disk')}
              </th>
              <th scope="col" className="px-3 py-3 w-[17%]">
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
          <tbody className="divide-y divide-[#F0EEE9] dark:divide-[#222226]">
            {servers.map((item) => {
              const { node, online, live, parsedTags } = item;
              const countryCode = extractCountryCode(node.region, node.country_code);
              const priceInfo = formatNodePriceDisplay(
                node.price,
                node.currency,
                node.billing_cycle
              );
              const expInfo = formatExpirationInfo(node.expired_at, node.auto_renewal);
              const shortCpu = formatShortCpuName(node.cpu_name);
              const shortOs = formatShortOsName(node.os);
              const memUsed = live?.ram.used ?? 0;
              const memTotal = live?.ram.total || node.mem_total;
              const diskUsed = live?.disk.used ?? 0;
              const diskTotal = live?.disk.total || node.disk_total;
              const trafficPct = item.traffic.hasLimit ? item.traffic.percent ?? 0 : 0;

              return (
                <tr
                  key={node.uuid}
                  onClick={() => onSelect(node.uuid)}
                  className="group cursor-pointer transition-colors hover:bg-[#FAF9F7] dark:hover:bg-[#1B1B1F]"
                >
                  {/* Server, Country Code, Status & Metadata */}
                  <td className="px-4 py-3.5 align-middle">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span
                          title={node.region}
                          className="inline-flex h-5 min-w-6 items-center justify-center rounded bg-[#F1EFEA] dark:bg-[#232328] px-1.5 font-mono text-[10px] font-semibold tracking-wide text-[#52525B] dark:text-[#D4D4D8] shrink-0"
                        >
                          {countryCode}
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelect(node.uuid);
                          }}
                          className="flex items-center gap-1 text-left font-semibold text-[#171717] dark:text-[#F4F4F5] group-hover:underline decoration-[#A1A1AA]/60 underline-offset-4 cursor-pointer focus-visible:outline-none focus-visible:underline min-w-0"
                        >
                          <span className="truncate">{node.name}</span>
                          <ChevronRight
                            className="h-3.5 w-3.5 shrink-0 text-[#A1A1AA] opacity-0 group-hover:opacity-100 transition-opacity"
                            aria-hidden="true"
                          />
                        </button>
                        <span
                          className={cn(
                            'h-1.5 w-1.5 rounded-full shrink-0',
                            online
                              ? 'bg-[#16A34A] dark:bg-[#22C55E]'
                              : 'bg-[#DC2626] dark:bg-[#EF4444]'
                          )}
                          title={online ? 'Online' : 'Offline'}
                          aria-label={online ? 'Online' : 'Offline'}
                        />
                      </div>

                      <div className="mt-1 flex items-center gap-1.5 pl-8 text-[11px] text-[#71717A] dark:text-[#A1A1AA] min-w-0 whitespace-nowrap">
                        <span className="truncate" title={node.os}>
                          {shortOs}
                        </span>
                        <span aria-hidden="true" className="shrink-0 opacity-45">·</span>
                        <span className="shrink-0">{node.virtualization}</span>
                        {showPrivateIp && node.ipv4 && (
                          <>
                            <span aria-hidden="true" className="shrink-0 opacity-45">·</span>
                            <span className="font-mono tabular-nums shrink-0">{node.ipv4}</span>
                          </>
                        )}
                        {showTags && parsedTags.length > 0 && (
                          <>
                            <span aria-hidden="true" className="shrink-0 opacity-45">·</span>
                            <span className="truncate font-mono text-[10px] text-[#A1A1AA] dark:text-[#71717A]">
                              {parsedTags.map((tag, idx) => (
                                <React.Fragment key={tag}>
                                  {idx > 0 && ' '}
                                  {onSelectTag ? (
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        onSelectTag(tag);
                                      }}
                                      className="hover:text-[#171717] dark:hover:text-[#F4F4F5] cursor-pointer"
                                    >
                                      #{tag}
                                    </button>
                                  ) : (
                                    <span>#{tag}</span>
                                  )}
                                </React.Fragment>
                              ))}
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </td>

                  {/* CPU + Model Name + Tick Meter */}
                  <td className="px-3 py-3.5 align-middle">
                    <div className="space-y-1.5">
                      <div className="flex items-baseline justify-between gap-2 text-xs">
                        <AnimatedNumber
                          value={item.cpuPercent}
                          format={(v) => formatPercent(v)}
                          className={cn(
                            'font-mono font-semibold',
                            getValueToneClass(item.cpuPercent, online)
                          )}
                        />
                        <span className="font-mono text-[10px] tabular-nums text-[#71717A] dark:text-[#A1A1AA] whitespace-nowrap">
                          {node.cpu_cores}c · L {item.load1.toFixed(2)}
                        </span>
                      </div>
                      <TickMeter value={item.cpuPercent} active={online} label="CPU utilization" />
                      <div
                        title={node.cpu_name}
                        className="truncate font-mono text-[10px] text-[#71717A] dark:text-[#A1A1AA]"
                      >
                        {shortCpu}
                      </div>
                    </div>
                  </td>

                  {/* Memory */}
                  <td className="px-3 py-3.5 align-middle">
                    <div className="space-y-1.5">
                      <div className="flex items-baseline justify-between gap-2 text-xs">
                        <AnimatedNumber
                          value={item.memPercent}
                          format={(v) => formatPercent(v)}
                          className={cn(
                            'font-mono font-semibold',
                            getValueToneClass(item.memPercent, online)
                          )}
                        />
                      </div>
                      <TickMeter value={item.memPercent} active={online} label="Memory utilization" />
                      <div className="font-mono text-[10px] tabular-nums text-[#71717A] dark:text-[#A1A1AA] whitespace-nowrap">
                        {formatBytes(memUsed, 1)} / {formatBytes(memTotal, 0)}
                      </div>
                    </div>
                  </td>

                  {/* Disk */}
                  <td className="px-3 py-3.5 align-middle">
                    <div className="space-y-1.5">
                      <div className="flex items-baseline justify-between gap-2 text-xs">
                        <AnimatedNumber
                          value={item.diskPercent}
                          format={(v) => formatPercent(v)}
                          className={cn(
                            'font-mono font-semibold',
                            getValueToneClass(item.diskPercent, online)
                          )}
                        />
                      </div>
                      <TickMeter value={item.diskPercent} active={online} label="Disk utilization" />
                      <div className="font-mono text-[10px] tabular-nums text-[#71717A] dark:text-[#A1A1AA] whitespace-nowrap">
                        {formatBytes(diskUsed, 0)} / {formatBytes(diskTotal, 0)}
                      </div>
                    </div>
                  </td>

                  {/* Live Network Speed + Bandwidth Quota */}
                  <td className="px-3 py-3.5 align-middle font-mono text-xs tabular-nums whitespace-nowrap">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1 text-[#171717] dark:text-[#F4F4F5]">
                        <ArrowUp
                          className="h-3 w-3 shrink-0 text-[#EA580C] dark:text-[#F97316]"
                          aria-hidden="true"
                        />
                        <AnimatedNumber value={item.netUp} format={(v) => formatSpeed(v)} />
                      </span>
                      <span className="inline-flex items-center gap-1 text-[#52525B] dark:text-[#A1A1AA]">
                        <ArrowDown
                          className="h-3 w-3 shrink-0 text-[#2563EB] dark:text-[#3B82F6]"
                          aria-hidden="true"
                        />
                        <AnimatedNumber value={item.netDown} format={(v) => formatSpeed(v)} />
                      </span>
                    </div>
                    <NetworkRatioBar up={item.netUp} down={item.netDown} active={online} />

                    {item.traffic.hasLimit ? (
                      <div
                        className="mt-1.5 space-y-1"
                        title={`Bandwidth (${formatTrafficLimitTypeLabel(item.traffic.limitType)}): ${formatBytes(item.traffic.usedBytes, 2)} / ${formatBytes(item.traffic.limitBytes, 1)} (${formatPercent(trafficPct)}) · ↑ ${formatBytes(item.totalUp, 2)} · ↓ ${formatBytes(item.totalDown, 2)}`}
                      >
                        <div className="flex items-center justify-between gap-2 text-[10px]">
                          <span className="text-[#71717A] dark:text-[#A1A1AA]">
                            {formatBytes(item.traffic.usedBytes, 1)} / {formatBytes(item.traffic.limitBytes, 0)}
                          </span>
                          <span
                            className={cn(
                              'font-semibold',
                              trafficPct >= 90
                                ? 'text-[#DC2626] dark:text-[#EF4444]'
                                : trafficPct >= 75
                                  ? 'text-[#D97706] dark:text-[#F59E0B]'
                                  : 'text-[#71717A] dark:text-[#A1A1AA]'
                            )}
                          >
                            {Math.round(trafficPct)}%
                          </span>
                        </div>
                        <TickMeter
                          value={trafficPct}
                          active={online}
                          label="Bandwidth quota usage"
                        />
                      </div>
                    ) : (
                      <div
                        className="mt-1.5 flex items-center justify-between gap-2 text-[10px] text-[#71717A] dark:text-[#A1A1AA]"
                        title={`Total transferred: ↑ ${formatBytes(item.totalUp, 2)} · ↓ ${formatBytes(item.totalDown, 2)} (Unlimited quota)`}
                      >
                        <span>{formatBytes(item.traffic.combinedTotal, 1)} used</span>
                        <span className="opacity-70">Unlimited</span>
                      </div>
                    )}
                  </td>

                  {/* Price & Expiry */}
                  {showPrice && (
                    <td className="px-3 py-3.5 text-right align-middle font-mono text-xs tabular-nums whitespace-nowrap">
                      <div className="font-medium text-[#171717] dark:text-[#F4F4F5]">
                        {priceInfo.main}
                        {priceInfo.cycle && (
                          <span
                            className={cn(
                              'font-normal text-[11px] text-[#71717A] dark:text-[#A1A1AA]',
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
                              : 'text-[#71717A] dark:text-[#A1A1AA]'
                        )}
                      >
                        {expInfo.text}
                      </div>
                    </td>
                  )}

                  {/* Uptime & Heartbeat */}
                  <td className="px-4 py-3.5 text-right align-middle font-mono text-xs tabular-nums whitespace-nowrap">
                    <div
                      className={cn(
                        'font-medium',
                        online
                          ? 'text-[#171717] dark:text-[#F4F4F5]'
                          : 'text-[#DC2626] dark:text-[#EF4444]'
                      )}
                    >
                      {online ? formatUptime(item.uptime) : 'Offline'}
                    </div>
                    <div className="mt-0.5 text-[11px] text-[#71717A] dark:text-[#A1A1AA]">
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

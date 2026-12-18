import React, { useEffect, useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BarChart3 } from 'lucide-react';
import { useReducedMotion } from 'motion/react';
import type { ThemeMode, TimeRangeHours } from '../../types/komari';
import { cn } from '../../utils/cn';
import { formatChartTimestamp } from '../../utils/telemetry';
import { AnimatedNumber } from '../ui/AnimatedNumber';
import { EmptyState, ErrorBanner, LoadingSkeleton } from '../ui/FeedbackStates';

export interface ChartSeriesDef {
  dataKey: string;
  label: string;
  color: string;
  /** Optional dataKey holding the unscaled true value for tooltip & live readout */
  displayDataKey?: string;
  /** Custom value formatter for this specific series */
  valueFormatter?: (value: number) => string;
  /** Allow clicking the legend pill to toggle series visibility */
  toggleable?: boolean;
  /** Initial visibility when toggleable is enabled (defaults to true) */
  defaultVisible?: boolean;
  /** Render stroke with a subtle dashed pattern */
  dashed?: boolean;
}

interface MonitoringChartProps {
  title: string;
  subtitle?: string;
  data: Record<string, string | number | null | undefined>[];
  series: ChartSeriesDef[];
  hours: TimeRangeHours;
  theme: ThemeMode;
  yAxisUnit?: string;
  yAxisDomain?: readonly [number, number];
  valueFormatter?: (value: number, dataKey: string) => string;
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  height?: number;
  animateOnChange?: boolean;
  className?: string;
}

export const MonitoringChart: React.FC<MonitoringChartProps> = React.memo(
  ({
    title,
    subtitle,
    data,
    series,
    hours,
    theme,
    yAxisUnit = '',
    yAxisDomain,
    valueFormatter,
    loading = false,
    error = null,
    onRetry,
    height = 240,
    animateOnChange = true,
    className,
  }) => {
    const prefersReducedMotion = useReducedMotion();
    const isDark = theme === 'dark';
    const gridColor = isDark ? '#27272A' : '#ECEAE4';
    const tickColor = isDark ? '#A1A1AA' : '#71717A';
    const tooltipBg = isDark ? '#18181B' : '#FFFFFF';
    const tooltipBorder = isDark ? '#27272A' : '#E8E6E1';

    const gradientPrefix = React.useId().replace(/:/g, '');

    const [hiddenSeries, setHiddenSeries] = useState<Record<string, boolean>>(() => {
      const init: Record<string, boolean> = {};
      for (const s of series) {
        if (s.defaultVisible === false) {
          init[s.dataKey] = true;
        }
      }
      return init;
    });

    // Sync default visibility when configurable series settings arrive dynamically
    const defaultVisSig = series
      .map((s) => `${s.dataKey}:${s.defaultVisible === false ? '0' : '1'}`)
      .join('|');
    useEffect(() => {
      setHiddenSeries((prev) => {
        const next: Record<string, boolean> = { ...prev };
        for (const s of series) {
          if (!(s.dataKey in next) && s.defaultVisible === false) {
            next[s.dataKey] = true;
          }
        }
        return next;
      });
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [defaultVisSig]);

    const toggleSeries = (dataKey: string) => {
      setHiddenSeries((prev) => ({
        ...prev,
        [dataKey]: !prev[dataKey],
      }));
    };

    const getLatestFiniteValue = (key: string): number | null => {
      if (data.length === 0) return null;
      // Check latest 2 points so slightly trailing interval metrics (like 120s CPU Steal)
      // still show current readout without fabricating stale data across offline gaps.
      const startIdx = Math.max(0, data.length - 2);
      for (let i = data.length - 1; i >= startIdx; i--) {
        const val = data[i]?.[key];
        if (typeof val === 'number' && Number.isFinite(val)) {
          return val;
        }
      }
      return null;
    };

    const visibleSeries = series.filter((s) => !hiddenSeries[s.dataKey]);

    return (
      <div
        className={cn(
          'rounded-xl border border-[#E8E6E1] dark:border-[#27272A] bg-[#FFFFFF] dark:bg-[#151518] p-5',
          className
        )}
      >
        <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="text-sm font-semibold text-[#171717] dark:text-[#F4F4F5]">
              {title}
            </h3>
            {subtitle && (
              <p className="mt-0.5 text-xs text-[#71717A] dark:text-[#A1A1AA]">{subtitle}</p>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-[#71717A] dark:text-[#A1A1AA]">
            {series.map((s) => {
              const isHidden = Boolean(hiddenSeries[s.dataKey]);
              const lookupKey = s.displayDataKey ?? s.dataKey;
              const latestNum = getLatestFiniteValue(lookupKey);

              const content = (
                <>
                  <span
                    className={cn(
                      'h-2 w-2 rounded-xs shrink-0 transition-opacity',
                      isHidden && 'opacity-35'
                    )}
                    style={{ backgroundColor: s.color }}
                    aria-hidden="true"
                  />
                  <span className={cn(isHidden && 'line-through opacity-55')}>{s.label}</span>
                  {latestNum !== null && !isHidden && (
                    <span
                      className="font-mono font-semibold tabular-nums text-[#171717] dark:text-[#F4F4F5]"
                      data-testid={`chart-live-${s.dataKey}`}
                    >
                      <AnimatedNumber
                        value={latestNum}
                        format={(v) =>
                          s.valueFormatter
                            ? s.valueFormatter(v)
                            : valueFormatter
                              ? valueFormatter(v, s.dataKey)
                              : `${v.toFixed(1)}${yAxisUnit}`
                        }
                      />
                    </span>
                  )}
                </>
              );

              if (s.toggleable) {
                return (
                  <button
                    key={s.dataKey}
                    type="button"
                    onClick={() => toggleSeries(s.dataKey)}
                    aria-pressed={!isHidden}
                    title={isHidden ? `Show ${s.label}` : `Hide ${s.label}`}
                    className={cn(
                      'inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 transition-colors cursor-pointer',
                      isHidden
                        ? 'border-transparent bg-[#FAF9F7] dark:bg-[#111114] text-[#A1A1AA] dark:text-[#71717A]'
                        : 'border-[#E8E6E1] dark:border-[#27272A] bg-[#FAF9F7] dark:bg-[#18181B] hover:border-[#D4D2CC] dark:hover:border-[#3F3F46]'
                    )}
                  >
                    {content}
                  </button>
                );
              }

              return (
                <span key={s.dataKey} className="inline-flex items-center gap-1.5">
                  {content}
                </span>
              );
            })}
          </div>
        </div>

        {error ? (
          <ErrorBanner message={error} onRetry={onRetry} />
        ) : loading ? (
          <LoadingSkeleton className="w-full" style={{ height }} />
        ) : data.length === 0 ? (
          <EmptyState
            icon={BarChart3}
            title="No telemetry samples"
            description="Historical metrics will appear here once Komari records samples for this time range."
            className="py-8"
          />
        ) : (
          <div style={{ width: '100%', height }} data-testid={`chart-${title.toLowerCase().replace(/\s+/g, '-')}`}>
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data} margin={{ top: 8, right: 18, left: 2, bottom: 0 }}>
                <defs>
                  {visibleSeries.map((s) => (
                    <linearGradient
                      key={s.dataKey}
                      id={`${gradientPrefix}-${s.dataKey}`}
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="1"
                    >
                      <stop
                        offset="5%"
                        stopColor={s.color}
                        stopOpacity={s.dashed ? (isDark ? 0.14 : 0.1) : isDark ? 0.22 : 0.16}
                      />
                      <stop offset="95%" stopColor={s.color} stopOpacity={0} />
                    </linearGradient>
                  ))}
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis
                  dataKey="time"
                  tickFormatter={(v) => formatChartTimestamp(String(v), hours)}
                  tick={{ fill: tickColor, fontSize: 11, fontFamily: 'JetBrains Mono, monospace' }}
                  tickLine={false}
                  axisLine={false}
                  minTickGap={36}
                  padding={{ left: 8, right: 12 }}
                />
                <YAxis
                  domain={yAxisDomain}
                  tick={{ fill: tickColor, fontSize: 11, fontFamily: 'JetBrains Mono, monospace' }}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(v) => (yAxisUnit ? `${v}${yAxisUnit}` : String(v))}
                  width={yAxisUnit.length > 2 ? 72 : 46}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: tooltipBg,
                    borderColor: tooltipBorder,
                    borderRadius: '8px',
                    fontSize: '12px',
                    boxShadow: '0 8px 24px rgba(0,0,0,0.18)',
                  }}
                  labelStyle={{
                    color: tickColor,
                    marginBottom: '6px',
                    fontFamily: 'JetBrains Mono, monospace',
                    fontSize: '11px',
                  }}
                  labelFormatter={(label) => {
                    const d = new Date(String(label));
                    return Number.isNaN(d.getTime())
                      ? String(label)
                      : d.toLocaleString([], {
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                          ...(hours <= 1 ? { second: '2-digit' } : {}),
                          hour12: false,
                        });
                  }}
                  formatter={(value, name, item) => {
                    const matched = series.find((s) => s.label === name || s.dataKey === name);
                    const payload = (item as { payload?: Record<string, unknown> } | undefined)?.payload;
                    const rawDisplay =
                      matched?.displayDataKey && payload && payload[matched.displayDataKey] != null
                        ? Number(payload[matched.displayDataKey])
                        : value === null || value === undefined
                          ? null
                          : Number(value);

                    if (rawDisplay === null || !Number.isFinite(rawDisplay)) {
                      return ['—', matched?.label ?? String(name)];
                    }

                    const formatted = matched?.valueFormatter
                      ? matched.valueFormatter(rawDisplay)
                      : valueFormatter
                        ? valueFormatter(rawDisplay, matched?.dataKey ?? String(name))
                        : `${rawDisplay.toFixed(1)}${yAxisUnit}`;
                    return [formatted, matched?.label ?? String(name)];
                  }}
                />
                {visibleSeries.map((s) => (
                  <Area
                    key={s.dataKey}
                    type="monotone"
                    dataKey={s.dataKey}
                    name={s.label}
                    stroke={s.color}
                    strokeWidth={s.dashed ? 1.85 : 2}
                    strokeDasharray={s.dashed ? '4 3' : undefined}
                    fillOpacity={1}
                    fill={`url(#${gradientPrefix}-${s.dataKey})`}
                    connectNulls={false}
                    isAnimationActive={animateOnChange && !prefersReducedMotion}
                    animationDuration={500}
                    animationEasing="ease-out"
                    activeDot={{ r: 4, strokeWidth: 0, fill: s.color }}
                  />
                ))}
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    );
  }
);
MonitoringChart.displayName = 'MonitoringChart';

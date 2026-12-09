import React from 'react';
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
import type { ThemeMode, TimeRangeHours } from '../../types/komari';
import { cn } from '../../utils/cn';
import { formatChartTimestamp } from '../../utils/telemetry';
import { EmptyState, ErrorBanner, LoadingSkeleton } from '../ui/FeedbackStates';

export interface ChartSeriesDef {
  dataKey: string;
  label: string;
  color: string;
}

interface MonitoringChartProps {
  title: string;
  subtitle?: string;
  data: Record<string, string | number>[];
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
    className,
  }) => {
    const isDark = theme === 'dark';
    const gridColor = isDark ? '#27272A' : '#ECEAE4';
    const tickColor = isDark ? '#A1A1AA' : '#71717A';
    const tooltipBg = isDark ? '#18181B' : '#FFFFFF';
    const tooltipBorder = isDark ? '#27272A' : '#E8E6E1';

    const gradientPrefix = React.useId().replace(/:/g, '');

    const latestPoint = data.length > 0 ? data[data.length - 1] : null;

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
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#71717A] dark:text-[#A1A1AA]">
            {series.map((s) => {
              const rawLatest = latestPoint?.[s.dataKey];
              const latestNum =
                typeof rawLatest === 'number' && Number.isFinite(rawLatest) ? rawLatest : null;
              const formattedLatest =
                latestNum !== null
                  ? valueFormatter
                    ? valueFormatter(latestNum, s.dataKey)
                    : `${latestNum.toFixed(1)}${yAxisUnit}`
                  : null;
              return (
                <span key={s.dataKey} className="inline-flex items-center gap-1.5">
                  <span
                    className="h-2 w-2 rounded-xs shrink-0"
                    style={{ backgroundColor: s.color }}
                    aria-hidden="true"
                  />
                  <span>{s.label}</span>
                  {formattedLatest && (
                    <span
                      className="font-mono font-semibold tabular-nums text-[#171717] dark:text-[#F4F4F5]"
                      data-testid={`chart-live-${s.dataKey}`}
                    >
                      {formattedLatest}
                    </span>
                  )}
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
                  {series.map((s) => (
                    <linearGradient
                      key={s.dataKey}
                      id={`${gradientPrefix}-${s.dataKey}`}
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="1"
                    >
                      <stop offset="5%" stopColor={s.color} stopOpacity={isDark ? 0.22 : 0.16} />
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
                  formatter={(value, name) => {
                    const num = Number(value ?? 0);
                    const matched = series.find((s) => s.label === name || s.dataKey === name);
                    const formatted = valueFormatter
                      ? valueFormatter(num, matched?.dataKey ?? String(name))
                      : `${num.toFixed(1)}${yAxisUnit}`;
                    return [formatted, matched?.label ?? String(name)];
                  }}
                />
                {series.map((s) => (
                  <Area
                    key={s.dataKey}
                    type="monotone"
                    dataKey={s.dataKey}
                    name={s.label}
                    stroke={s.color}
                    strokeWidth={2}
                    fillOpacity={1}
                    fill={`url(#${gradientPrefix}-${s.dataKey})`}
                    isAnimationActive={false}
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

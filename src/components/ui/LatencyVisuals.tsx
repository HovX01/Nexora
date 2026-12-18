import React from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { useSmoothedNullableSeries } from '../../hooks/useSmoothedSeries';
import { cn } from '../../utils/cn';
import { formatLatencyMs, getLatencyRangePosition } from '../../utils/telemetry';
import { AnimatedNumber } from './AnimatedNumber';

interface PlotPoint {
  x: number;
  y: number;
}

interface SegmentedGeometry {
  segments: string[];
  areaSegments: string[];
  isolatedPoints: PlotPoint[];
  dropXs: number[];
  lastValidPoint: PlotPoint | null;
}

function buildSmoothCurve(pts: PlotPoint[]): string {
  if (pts.length === 0) return '';
  if (pts.length === 1) return `M ${pts[0].x.toFixed(2)} ${pts[0].y.toFixed(2)}`;
  let d = `M ${pts[0].x.toFixed(2)} ${pts[0].y.toFixed(2)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i];
    const p1 = pts[i + 1];
    const midX = (p0.x + p1.x) / 2;
    d += ` C ${midX.toFixed(2)} ${p0.y.toFixed(2)}, ${midX.toFixed(2)} ${p1.y.toFixed(2)}, ${p1.x.toFixed(2)} ${p1.y.toFixed(2)}`;
  }
  return d;
}

function buildSegmentedGeometry(
  values: Array<number | null>,
  width: number,
  height: number,
  padTop: number,
  padBottom: number
): SegmentedGeometry {
  const safeValues: Array<number | null> =
    values.length >= 2 ? values : values.length === 1 ? [values[0], values[0]] : [null, null];

  const validNums = safeValues.filter(
    (v): v is number => v !== null && Number.isFinite(v) && v >= 0
  );

  if (validNums.length === 0) {
    const denom = Math.max(1, safeValues.length - 1);
    return {
      segments: [],
      areaSegments: [],
      isolatedPoints: [],
      dropXs: safeValues.map((_, i) => (i / denom) * width),
      lastValidPoint: null,
    };
  }

  const minVal = Math.min(...validNums);
  const maxVal = Math.max(...validNums);
  const paddedMin = Math.max(0, minVal - Math.max(1.5, (maxVal - minVal) * 0.2));
  const paddedMax = Math.max(paddedMin + 2, maxVal + Math.max(1.5, (maxVal - minVal) * 0.2));
  const span = Math.max(1, paddedMax - paddedMin);

  const plotHeight = Math.max(6, height - padTop - padBottom);
  const baseY = height - padBottom;
  const denom = Math.max(1, safeValues.length - 1);

  const segments: string[] = [];
  const areaSegments: string[] = [];
  const isolatedPoints: PlotPoint[] = [];
  const dropXs: number[] = [];
  let currentRun: PlotPoint[] = [];
  let lastValidPoint: PlotPoint | null = null;

  const flushRun = () => {
    if (currentRun.length >= 2) {
      const path = buildSmoothCurve(currentRun);
      segments.push(path);
      const first = currentRun[0];
      const last = currentRun[currentRun.length - 1];
      areaSegments.push(
        `${path} L ${last.x.toFixed(2)} ${baseY.toFixed(2)} L ${first.x.toFixed(2)} ${baseY.toFixed(2)} Z`
      );
    } else if (currentRun.length === 1) {
      isolatedPoints.push(currentRun[0]);
    }
    currentRun = [];
  };

  safeValues.forEach((val, idx) => {
    const x = (idx / denom) * width;
    if (val === null || !Number.isFinite(val) || val < 0) {
      dropXs.push(x);
      flushRun();
      return;
    }
    const norm = Math.max(0, Math.min(1, (val - paddedMin) / span));
    const y = baseY - norm * plotHeight;
    const pt = { x, y };
    currentRun.push(pt);
    lastValidPoint = pt;
  });
  flushRun();

  return {
    segments,
    areaSegments,
    isolatedPoints,
    dropXs,
    lastValidPoint,
  };
}

interface LatencyBeaconProps {
  tone?: 'good' | 'warning' | 'danger';
  color?: string;
  active?: boolean;
  size?: 'sm' | 'md';
}

/**
 * Live ping probe indicator dot with subtle expanding sonar ripple while probing.
 */
export const LatencyBeacon: React.FC<LatencyBeaconProps> = React.memo(
  ({ tone = 'good', color, active = true, size = 'sm' }) => {
    const prefersReducedMotion = useReducedMotion();

    const toneBgClass = color
      ? undefined
      : tone === 'danger'
        ? 'bg-[#DC2626] dark:bg-[#EF4444]'
        : tone === 'warning'
          ? 'bg-[#D97706] dark:bg-[#F59E0B]'
          : 'bg-[#16A34A] dark:bg-[#22C55E]';

    const dotSize = size === 'md' ? 'h-2 w-2' : 'h-1.5 w-1.5';

    return (
      <span
        className={cn('relative inline-flex shrink-0 items-center justify-center', dotSize)}
        aria-hidden="true"
      >
        {active && !prefersReducedMotion && (
          <span
            className={cn(
              'absolute -inset-0.5 rounded-full opacity-45 animate-ping',
              toneBgClass
            )}
            style={color ? { backgroundColor: color } : undefined}
          />
        )}
        <span
          className={cn('relative block rounded-full', dotSize, toneBgClass)}
          style={color ? { backgroundColor: color } : undefined}
        />
      </span>
    );
  }
);
LatencyBeacon.displayName = 'LatencyBeacon';

interface LatencyMiniWaveProps {
  values: Array<number | null>;
  tone: 'good' | 'warning' | 'danger';
  active?: boolean;
  className?: string;
}

/**
 * Full-width inline RTT sparkline for Overview ServerCard probes with gradient fill,
 * full-span animated signal sweep, honest packet-drop markers, and circular live tip beacon.
 */
export const LatencyMiniWave: React.FC<LatencyMiniWaveProps> = React.memo(
  ({ values, tone, active = true, className }) => {
    const uid = React.useId().replace(/:/g, '');
    const prefersReducedMotion = useReducedMotion();
    const width = 220;
    const height = 20;
    const smoothedValues = useSmoothedNullableSeries(values, 480);
    const geom = React.useMemo(
      () => buildSegmentedGeometry(smoothedValues, width, height, 3, 2.5),
      [smoothedValues]
    );

    const strokeClass =
      tone === 'danger'
        ? 'stroke-[#DC2626] dark:stroke-[#EF4444]'
        : tone === 'warning'
          ? 'stroke-[#D97706] dark:stroke-[#F59E0B]'
          : 'stroke-[#16A34A] dark:stroke-[#22C55E]';

    const beaconBgClass =
      tone === 'danger'
        ? 'bg-[#DC2626] dark:bg-[#EF4444]'
        : tone === 'warning'
          ? 'bg-[#D97706] dark:bg-[#F59E0B]'
          : 'bg-[#16A34A] dark:bg-[#22C55E]';

    const stopColor =
      tone === 'danger'
        ? '#EF4444'
        : tone === 'warning'
          ? '#F59E0B'
          : '#22C55E';

    const gradId = `nx-mini-lat-${uid}`;
    const tipLeftPct = geom.lastValidPoint ? (geom.lastValidPoint.x / width) * 100 : 100;
    const tipTopPct = geom.lastValidPoint ? (geom.lastValidPoint.y / height) * 100 : 50;

    return (
      <div
        aria-hidden="true"
        className={cn(
          'relative h-[20px] w-full select-none pr-1.5',
          className
        )}
      >
        <div className="relative h-full w-full">
          <svg
            width="100%"
            height={height}
            viewBox={`0 0 ${width} ${height}`}
            preserveAspectRatio="none"
            fill="none"
            className="block overflow-visible"
          >
            <defs>
              <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={stopColor} stopOpacity="0.2" />
                <stop offset="100%" stopColor={stopColor} stopOpacity="0" />
              </linearGradient>
            </defs>

            {/* Baseline */}
            <line
              x1="0"
              y1={height - 2.5}
              x2={width}
              y2={height - 2.5}
              className="stroke-[#E8E6E1] dark:stroke-[#27272A]"
              strokeWidth="1"
              vectorEffect="non-scaling-stroke"
            />

            {/* Timeout / drop stems */}
            {geom.dropXs.slice(0, 16).map((dx, i) => (
              <line
                key={`drop-${i}`}
                x1={dx.toFixed(2)}
                y1={2.5}
                x2={dx.toFixed(2)}
                y2={height - 2.5}
                className="stroke-[#DC2626]/70 dark:stroke-[#EF4444]/80"
                strokeWidth="1.3"
                strokeDasharray="1.5 1.5"
                vectorEffect="non-scaling-stroke"
              />
            ))}

            {/* Soft gradient area fill */}
            {geom.areaSegments.map((d, i) => (
              <path key={`area-${i}`} d={d} fill={`url(#${gradId})`} />
            ))}

            {/* Base waveform curves */}
            {geom.segments.map((d, i) => (
              <path
                key={`seg-${i}`}
                d={d}
                className={strokeClass}
                strokeWidth="1.55"
                strokeLinecap="round"
                strokeLinejoin="round"
                vectorEffect="non-scaling-stroke"
                opacity={active ? 0.8 : 0.42}
              />
            ))}

            {/* Traveling telemetry highlight pulse */}
            {active &&
              !prefersReducedMotion &&
              geom.segments.map((d, i) => (
                <path
                  key={`sweep-${i}`}
                  d={d}
                  pathLength={100}
                  className={cn(strokeClass, 'nx-latency-sweep-wide')}
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  vectorEffect="non-scaling-stroke"
                />
              ))}
          </svg>

          {/* Circular isolated points */}
          {geom.isolatedPoints.map((pt, i) => (
            <span
              key={`iso-${i}`}
              className={cn(
                'pointer-events-none absolute h-1 w-1 -translate-x-1/2 -translate-y-1/2 rounded-full',
                beaconBgClass
              )}
              style={{
                left: `${((pt.x / width) * 100).toFixed(1)}%`,
                top: `${((pt.y / height) * 100).toFixed(1)}%`,
              }}
            />
          ))}

          {/* Live circular signal tip */}
          {active && geom.lastValidPoint && (
            <span
              className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2"
              style={{
                left: `${tipLeftPct.toFixed(2)}%`,
                top: `${tipTopPct.toFixed(2)}%`,
              }}
            >
              {!prefersReducedMotion && (
                <span
                  className={cn(
                    'absolute -inset-0.5 rounded-full opacity-40 animate-ping',
                    beaconBgClass
                  )}
                />
              )}
              <span className={cn('relative block h-1.5 w-1.5 rounded-full', beaconBgClass)} />
            </span>
          )}
        </div>
      </div>
    );
  }
);
LatencyMiniWave.displayName = 'LatencyMiniWave';

interface LatencyProbeWaveProps {
  values: Array<number | null>;
  color: string;
  active?: boolean;
  latestMs: number | null;
  minMs: number | null;
  maxMs: number | null;
  className?: string;
}

/**
 * Rich animated RTT waveform & spread indicator for Server Details probe cards.
 */
export const LatencyProbeWave: React.FC<LatencyProbeWaveProps> = React.memo(
  ({ values, color, active = true, latestMs, minMs, maxMs, className }) => {
    const uid = React.useId().replace(/:/g, '');
    const prefersReducedMotion = useReducedMotion();
    const width = 260;
    const height = 46;

    const smoothedValues = useSmoothedNullableSeries(values, 480);
    const geom = React.useMemo(
      () => buildSegmentedGeometry(smoothedValues, width, height, 6, 4),
      [smoothedValues]
    );

    const gradId = `nx-lat-grad-${uid}`;
    const rangePct = getLatencyRangePosition(latestMs, minMs, maxMs);

    const tipLeftPct = geom.lastValidPoint ? (geom.lastValidPoint.x / width) * 100 : 100;
    const tipTopPct = geom.lastValidPoint ? (geom.lastValidPoint.y / height) * 100 : 50;

    return (
      <div className={cn('space-y-2', className)}>
        {/* Animated RTT Waveform */}
        <div className="relative h-[46px] w-full select-none pr-1.5" aria-hidden="true">
          <div className="relative h-full w-full">
            <svg
              width="100%"
              height={height}
              viewBox={`0 0 ${width} ${height}`}
              preserveAspectRatio="none"
              fill="none"
              className="block overflow-visible"
            >
              <defs>
                <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={color} stopOpacity="0.22" />
                  <stop offset="100%" stopColor={color} stopOpacity="0.01" />
                </linearGradient>
              </defs>

              {/* Quiet midpoint & baseline */}
              <line
                x1="0"
                y1={((height - 4 + 6) / 2).toFixed(1)}
                x2={width}
                y2={((height - 4 + 6) / 2).toFixed(1)}
                className="stroke-[#E8E6E1]/70 dark:stroke-[#27272A]/80"
                strokeWidth="1"
                strokeDasharray="3 3"
                vectorEffect="non-scaling-stroke"
              />
              <line
                x1="0"
                y1={height - 4}
                x2={width}
                y2={height - 4}
                className="stroke-[#E8E6E1] dark:stroke-[#27272A]"
                strokeWidth="1"
                vectorEffect="non-scaling-stroke"
              />

              {/* Packet timeout stems */}
              {geom.dropXs.map((dx, i) => (
                <line
                  key={`drop-${i}`}
                  x1={dx.toFixed(2)}
                  y1={4}
                  x2={dx.toFixed(2)}
                  y2={height - 4}
                  className="stroke-[#DC2626]/70 dark:stroke-[#EF4444]/80"
                  strokeWidth="1.5"
                  strokeDasharray="2 2"
                  vectorEffect="non-scaling-stroke"
                />
              ))}

              {/* Gradient area fill under valid RTT segments */}
              {geom.areaSegments.map((d, i) => (
                <path key={`area-${i}`} d={d} fill={`url(#${gradId})`} />
              ))}

              {/* Base RTT trace */}
              {geom.segments.map((d, i) => (
                <path
                  key={`line-${i}`}
                  d={d}
                  stroke={color}
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  vectorEffect="non-scaling-stroke"
                  opacity={active ? 0.85 : 0.45}
                />
              ))}

              {/* Animated telemetry pulse sweeping across curve */}
              {active &&
                !prefersReducedMotion &&
                geom.segments.map((d, i) => (
                  <path
                    key={`pulse-${i}`}
                    d={d}
                    pathLength={100}
                    stroke={color}
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    vectorEffect="non-scaling-stroke"
                    className="nx-latency-sweep-wide"
                  />
                ))}
            </svg>

            {/* Isolated point markers (kept circular in HTML layer) */}
            {geom.isolatedPoints.map((pt, i) => (
              <span
                key={`iso-${i}`}
                className="pointer-events-none absolute h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full"
                style={{
                  left: `${((pt.x / width) * 100).toFixed(1)}%`,
                  top: `${((pt.y / height) * 100).toFixed(1)}%`,
                  backgroundColor: color,
                }}
              />
            ))}

            {/* Live circular tip beacon */}
            {active && geom.lastValidPoint && (
              <span
                className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2"
                style={{
                  left: `${tipLeftPct.toFixed(2)}%`,
                  top: `${tipTopPct.toFixed(2)}%`,
                }}
              >
                {!prefersReducedMotion && (
                  <span
                    className="absolute -inset-1 rounded-full opacity-40 animate-ping"
                    style={{ backgroundColor: color }}
                  />
                )}
                <span
                  className="relative block h-2 w-2 rounded-full shadow-xs"
                  style={{ backgroundColor: color }}
                />
              </span>
            )}
          </div>
        </div>

        {/* Min / Latest / Max Spread Meter */}
        {minMs !== null && maxMs !== null && (
          <div className="space-y-1">
            <div className="relative h-[3px] w-full overflow-hidden rounded-full bg-[#ECEAE4] dark:bg-[#27272A]">
              <motion.div
                className="h-full w-full origin-left rounded-full"
                style={{ backgroundColor: color, opacity: active ? 0.85 : 0.45 }}
                initial={{ scaleX: 0 }}
                animate={{ scaleX: rangePct !== null ? Math.max(0.06, rangePct / 100) : 0 }}
                transition={
                  prefersReducedMotion
                    ? { duration: 0 }
                    : { type: 'spring', stiffness: 120, damping: 20 }
                }
              />
            </div>
            <div className="flex items-center justify-between font-mono text-[10px] tabular-nums text-[#71717A] dark:text-[#A1A1AA]">
              <span>
                Min <AnimatedNumber value={minMs} format={(v) => formatLatencyMs(v)} />
              </span>
              <span>
                Max <AnimatedNumber value={maxMs} format={(v) => formatLatencyMs(v)} />
              </span>
            </div>
          </div>
        )}
      </div>
    );
  }
);
LatencyProbeWave.displayName = 'LatencyProbeWave';

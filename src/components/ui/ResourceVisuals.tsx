import React from 'react';
import { Cpu } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { useSmoothedNetSamples } from '../../hooks/useSmoothedSeries';
import type { NodeNetSample } from '../../types/komari';
import { cn } from '../../utils/cn';
import { getResourceSeverity } from '../../utils/telemetry';

interface TickMeterProps {
  value: number;
  active?: boolean;
  label?: string;
  className?: string;
}

/**
 * Ultra-clean 3px Swiss-instrument progress bar with subtle 25% / 50% / 75% tick dividers.
 * Uses crisp monochrome charcoal/off-white under normal load and reserves amber/crimson
 * strictly for warning/critical thresholds.
 */
export const TickMeter: React.FC<TickMeterProps> = React.memo(
  ({ value, active = true, label = 'Resource utilization', className }) => {
    const clamped = Math.max(0, Math.min(100, Number.isFinite(value) ? value : 0));
    const severity = getResourceSeverity(clamped);

    const fillClass = !active
      ? 'bg-[#A1A1AA]/40 dark:bg-[#52525B]'
      : severity === 'danger'
        ? 'bg-[#DC2626] dark:bg-[#EF4444]'
        : severity === 'warning'
          ? 'bg-[#D97706] dark:bg-[#F59E0B]'
          : 'bg-[#18181B] dark:bg-[#E4E4E7]';

    return (
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(clamped)}
        className={cn(
          'relative h-[3px] w-full overflow-hidden rounded-full bg-[#E8E6E1] dark:bg-[#27272A]',
          className
        )}
      >
        <div
          className={cn(
            'h-full rounded-full transition-[width] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]',
            fillClass
          )}
          style={{ width: `${clamped}%` }}
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-1/4 w-px bg-[#FFFFFF] dark:bg-[#151518]"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-1/2 w-px bg-[#FFFFFF] dark:bg-[#151518]"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-3/4 w-px bg-[#FFFFFF] dark:bg-[#151518]"
        />
      </div>
    );
  }
);
TickMeter.displayName = 'TickMeter';

interface NetSparklineProps {
  samples: NodeNetSample[];
  width?: number;
  height?: number;
  responsive?: boolean;
  showLiveDot?: boolean;
  className?: string;
}

function buildSmoothPath(pts: { x: number; y: number }[]): string {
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

/**
 * Dual-channel live SVG waveform visualizer for Upload (orange) and Download (blue)
 * bandwidth with soft area gradients and pulsing live-activity endpoint beacons.
 */
export const NetSparkline: React.FC<NetSparklineProps> = React.memo(
  ({
    samples,
    width = 160,
    height = 38,
    responsive = false,
    showLiveDot = true,
    className,
  }) => {
    const uid = React.useId().replace(/:/g, '');
    const prefersReducedMotion = useReducedMotion();

    const smoothedSamples = useSmoothedNetSamples(samples, 480);

    const padded: NodeNetSample[] =
      smoothedSamples.length >= 2
        ? smoothedSamples
        : smoothedSamples.length === 1
          ? [smoothedSamples[0], smoothedSamples[0]]
          : [
              { up: 0, down: 0 },
              { up: 0, down: 0 },
            ];

    let peak = 0;
    let floor = Number.POSITIVE_INFINITY;
    for (const s of padded) {
      if (s.up > peak) peak = s.up;
      if (s.down > peak) peak = s.down;
      if (s.up < floor) floor = s.up;
      if (s.down < floor) floor = s.down;
    }

    const hasSignal = peak > 0;
    const minVal = hasSignal ? Math.max(0, floor * 0.42) : 0;
    const maxVal = hasSignal ? Math.max(peak * 1.18, minVal + 1) : 1;
    const span = Math.max(1, maxVal - minVal);

    const plotWidth = Math.max(12, width);
    const padTop = 4;
    const padBottom = 3;
    const plotHeight = Math.max(8, height - padTop - padBottom);
    const baseY = height - padBottom;

    const coords = (getter: (s: NodeNetSample) => number) => {
      const denom = Math.max(1, padded.length - 1);
      return padded.map((s, idx) => {
        const x = (idx / denom) * plotWidth;
        const val = getter(s);
        const norm = hasSignal ? Math.max(0, Math.min(1, (val - minVal) / span)) : 0;
        const y = baseY - norm * plotHeight;
        return { x, y };
      });
    };

    const upPts = coords((s) => s.up);
    const downPts = coords((s) => s.down);
    const upPath = buildSmoothPath(upPts);
    const downPath = buildSmoothPath(downPts);

    const lastUp = upPts[upPts.length - 1];
    const lastDown = downPts[downPts.length - 1];
    const upAreaPath = `${upPath} L ${lastUp.x.toFixed(2)} ${baseY.toFixed(2)} L 0 ${baseY.toFixed(2)} Z`;
    const downAreaPath = `${downPath} L ${lastDown.x.toFixed(2)} ${baseY.toFixed(2)} L 0 ${baseY.toFixed(2)} Z`;

    const upGradId = `nx-sp-up-${uid}`;
    const downGradId = `nx-sp-dn-${uid}`;

    const upTopPct = (lastUp.y / height) * 100;
    const downTopPct = (lastDown.y / height) * 100;

    return (
      <div
        aria-hidden="true"
        className={cn(
          'relative select-none',
          responsive ? 'w-full' : 'shrink-0',
          showLiveDot && 'pr-1.5',
          className
        )}
        style={{ width: responsive ? undefined : width, height }}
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
              <linearGradient id={upGradId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#F97316" stopOpacity="0.24" />
                <stop offset="100%" stopColor="#F97316" stopOpacity="0" />
              </linearGradient>
              <linearGradient id={downGradId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#3B82F6" stopOpacity="0.22" />
                <stop offset="100%" stopColor="#3B82F6" stopOpacity="0" />
              </linearGradient>
            </defs>

            {/* Quiet midpoint hairline & baseline */}
            <line
              x1="0"
              y1={(padTop + plotHeight * 0.5).toFixed(1)}
              x2={plotWidth}
              y2={(padTop + plotHeight * 0.5).toFixed(1)}
              className="stroke-[#E8E6E1]/70 dark:stroke-[#27272A]/75"
              strokeWidth="1"
              strokeDasharray="2 3"
              vectorEffect="non-scaling-stroke"
            />
            <line
              x1="0"
              y1={baseY}
              x2={plotWidth}
              y2={baseY}
              className="stroke-[#E8E6E1] dark:stroke-[#27272A]"
              strokeWidth="1"
              vectorEffect="non-scaling-stroke"
            />

            {/* Soft gradient area fills */}
            {hasSignal && (
              <>
                <path d={downAreaPath} fill={`url(#${downGradId})`} />
                <path d={upAreaPath} fill={`url(#${upGradId})`} />
              </>
            )}

            {/* Smooth waveform traces */}
            <path
              d={downPath}
              className="stroke-[#2563EB] dark:stroke-[#3B82F6]"
              strokeWidth="1.7"
              strokeLinecap="round"
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
              opacity={hasSignal ? 0.9 : 0.35}
            />
            <path
              d={upPath}
              className="stroke-[#EA580C] dark:stroke-[#F97316]"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
              opacity={hasSignal ? 0.95 : 0.35}
            />
          </svg>

          {/* Perfectly circular live signal lights anchored precisely to the curve tip */}
          {showLiveDot && hasSignal && (
            <>
              <span
                className="pointer-events-none absolute right-0 -translate-y-1/2 translate-x-1/2"
                style={{ top: `${downTopPct.toFixed(2)}%` }}
              >
                {!prefersReducedMotion && (
                  <span className="absolute -inset-1 rounded-full bg-[#2563EB]/35 dark:bg-[#3B82F6]/40 animate-ping" />
                )}
                <span className="relative block h-1.5 w-1.5 rounded-full bg-[#2563EB] dark:bg-[#3B82F6] shadow-[0_0_6px_rgba(59,130,246,0.75)]" />
              </span>

              <span
                className="pointer-events-none absolute right-0 -translate-y-1/2 translate-x-1/2"
                style={{ top: `${upTopPct.toFixed(2)}%` }}
              >
                {!prefersReducedMotion && (
                  <span className="absolute -inset-1 rounded-full bg-[#EA580C]/35 dark:bg-[#F97316]/40 animate-ping" />
                )}
                <span className="relative block h-1.5 w-1.5 rounded-full bg-[#EA580C] dark:bg-[#F97316] shadow-[0_0_6px_rgba(249,115,22,0.8)]" />
              </span>
            </>
          )}
        </div>
      </div>
    );
  }
);
NetSparkline.displayName = 'NetSparkline';

interface MiniCpuRingProps {
  value: number;
  active?: boolean;
  size?: number;
}

export const MiniCpuRing: React.FC<MiniCpuRingProps> = React.memo(
  ({ value, active = true, size = 34 }) => {
    const prefersReducedMotion = useReducedMotion();
    const clamped = Math.max(0, Math.min(100, Number.isFinite(value) ? value : 0));
    const severity = getResourceSeverity(clamped);

    const strokeWidth = 2.6;
    const radius = (size - strokeWidth) / 2;
    const circumference = 2 * Math.PI * radius;
    const targetOffset = circumference - (clamped / 100) * circumference;

    const strokeClass = !active
      ? 'stroke-[#A1A1AA]/40 dark:stroke-[#52525B]'
      : severity === 'danger'
        ? 'stroke-[#DC2626] dark:stroke-[#EF4444]'
        : severity === 'warning'
          ? 'stroke-[#D97706] dark:stroke-[#F59E0B]'
          : 'stroke-[#18181B] dark:stroke-[#E4E4E7]';

    const iconClass = !active
      ? 'text-[#A1A1AA] dark:text-[#52525B]'
      : severity === 'danger'
        ? 'text-[#DC2626] dark:text-[#EF4444]'
        : severity === 'warning'
          ? 'text-[#D97706] dark:text-[#F59E0B]'
          : 'text-[#52525B] dark:text-[#A1A1AA]';

    return (
      <div
        className="relative flex shrink-0 items-center justify-center"
        style={{ width: size, height: size }}
        aria-hidden="true"
      >
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            strokeWidth={strokeWidth}
            className="stroke-[#E8E6E1] dark:stroke-[#27272A]"
          />
          <motion.circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={circumference}
            initial={{ strokeDashoffset: circumference }}
            animate={{ strokeDashoffset: targetOffset }}
            transition={
              prefersReducedMotion
                ? { duration: 0 }
                : { type: 'spring', stiffness: 105, damping: 18, mass: 0.65 }
            }
            className={strokeClass}
          />
        </svg>
        <Cpu className={cn('absolute h-3 w-3 transition-colors', iconClass)} />
      </div>
    );
  }
);
MiniCpuRing.displayName = 'MiniCpuRing';

interface SegmentedMemoryMeterProps {
  value: number;
  active?: boolean;
  segments?: number;
}

export const SegmentedMemoryMeter: React.FC<SegmentedMemoryMeterProps> = React.memo(
  ({ value, active = true }) => (
    <TickMeter value={value} active={active} label="Memory utilization" />
  )
);
SegmentedMemoryMeter.displayName = 'SegmentedMemoryMeter';

interface PrecisionDiskMeterProps {
  value: number;
  active?: boolean;
}

export const PrecisionDiskMeter: React.FC<PrecisionDiskMeterProps> = React.memo(
  ({ value, active = true }) => (
    <TickMeter value={value} active={active} label="Disk utilization" />
  )
);
PrecisionDiskMeter.displayName = 'PrecisionDiskMeter';

interface NetworkRatioBarProps {
  up: number;
  down: number;
  active?: boolean;
}

/**
 * Dual-channel live TX/RX activity micro-bar comparing upload (orange) vs download (blue).
 */
export const NetworkRatioBar: React.FC<NetworkRatioBarProps> = React.memo(
  ({ up, down, active = true }) => {
    const prefersReducedMotion = useReducedMotion();
    const total = Math.max(0, up) + Math.max(0, down);
    const hasTraffic = active && total > 0;
    const upRatio = hasTraffic ? Math.max(8, Math.min(92, (up / total) * 100)) : 0;
    const downRatio = hasTraffic ? 100 - upRatio : 0;

    return (
      <div
        className="mt-1.5 flex h-[3px] w-full overflow-hidden rounded-full bg-[#E8E6E1] dark:bg-[#27272A]"
        aria-hidden="true"
      >
        {hasTraffic && (
          <>
            <motion.div
              className="h-full bg-[#EA580C] dark:bg-[#F97316]"
              initial={{ width: 0 }}
              animate={{ width: `${upRatio}%` }}
              transition={
                prefersReducedMotion
                  ? { duration: 0 }
                  : { type: 'spring', stiffness: 110, damping: 22 }
              }
            />
            <motion.div
              className="h-full bg-[#2563EB] dark:bg-[#3B82F6]"
              initial={{ width: 0 }}
              animate={{ width: `${downRatio}%` }}
              transition={
                prefersReducedMotion
                  ? { duration: 0 }
                  : { type: 'spring', stiffness: 110, damping: 22 }
              }
            />
          </>
        )}
      </div>
    );
  }
);
NetworkRatioBar.displayName = 'NetworkRatioBar';

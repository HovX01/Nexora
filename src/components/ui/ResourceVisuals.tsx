import React from 'react';
import { Cpu } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { cn } from '../../utils/cn';
import { getResourceSeverity } from '../../utils/telemetry';

interface MiniCpuRingProps {
  value: number;
  active?: boolean;
  size?: number;
}

/**
 * Compact 36px animated SVG radial ring for live CPU utilization in the VPS list.
 */
export const MiniCpuRing: React.FC<MiniCpuRingProps> = React.memo(
  ({ value, active = true, size = 36 }) => {
    const prefersReducedMotion = useReducedMotion();
    const clamped = Math.max(0, Math.min(100, Number.isFinite(value) ? value : 0));
    const severity = getResourceSeverity(clamped);

    const strokeWidth = 3.2;
    const radius = (size - strokeWidth) / 2;
    const circumference = 2 * Math.PI * radius;
    const targetOffset = circumference - (clamped / 100) * circumference;

    const strokeClass = !active
      ? 'stroke-[#94A3B8]/40 dark:stroke-[#475569]'
      : severity === 'danger'
        ? 'stroke-[#DC2626] dark:stroke-[#EF4444]'
        : severity === 'warning'
          ? 'stroke-[#D97706] dark:stroke-[#F59E0B]'
          : 'stroke-[#4F46E5] dark:stroke-[#6366F1]';

    const iconClass = !active
      ? 'text-[#94A3B8] dark:text-[#475569]'
      : severity === 'danger'
        ? 'text-[#DC2626] dark:text-[#EF4444]'
        : severity === 'warning'
          ? 'text-[#D97706] dark:text-[#F59E0B]'
          : 'text-[#4F46E5] dark:text-[#818CF8]';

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
            className="stroke-[#E2E8F0] dark:stroke-[#1B2638]"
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
        <Cpu className={cn('absolute h-3.5 w-3.5 transition-colors', iconClass)} />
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

/**
 * 10-cell precision hardware RAM block meter that smoothly fills and pulses
 * on the leading active memory cell.
 */
export const SegmentedMemoryMeter: React.FC<SegmentedMemoryMeterProps> = React.memo(
  ({ value, active = true, segments = 10 }) => {
    const clamped = Math.max(0, Math.min(100, Number.isFinite(value) ? value : 0));
    const severity = getResourceSeverity(clamped);
    const exactFilled = (clamped / 100) * segments;
    const filledCount = Math.round(exactFilled);

    const activeColor = !active
      ? 'bg-[#94A3B8]/40 dark:bg-[#475569]'
      : severity === 'danger'
        ? 'bg-[#DC2626] dark:bg-[#EF4444]'
        : severity === 'warning'
          ? 'bg-[#D97706] dark:bg-[#F59E0B]'
          : 'bg-[#4F46E5] dark:bg-[#6366F1]';

    return (
      <div
        className="flex w-full items-center gap-[3px]"
        role="progressbar"
        aria-valuenow={Math.round(clamped)}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label="Memory utilization"
      >
        {Array.from({ length: segments }).map((_, idx) => {
          const isLit = idx < filledCount;
          const isEdge = active && isLit && idx === filledCount - 1;
          return (
            <span
              key={idx}
              className={cn(
                'h-2 flex-1 rounded-[2px] transition-all duration-300',
                isLit
                  ? cn(activeColor, 'scale-y-100', isEdge && 'nx-cell-pulse')
                  : 'bg-[#E2E8F0] dark:bg-[#1B2638] scale-y-[0.78]'
              )}
            />
          );
        })}
      </div>
    );
  }
);
SegmentedMemoryMeter.displayName = 'SegmentedMemoryMeter';

interface PrecisionDiskMeterProps {
  value: number;
  active?: boolean;
}

/**
 * Precision notched storage gauge with spring-animated fill, active shimmer sweep,
 * and subtle 25% / 50% / 75% scale ticks.
 */
export const PrecisionDiskMeter: React.FC<PrecisionDiskMeterProps> = React.memo(
  ({ value, active = true }) => {
    const prefersReducedMotion = useReducedMotion();
    const clamped = Math.max(0, Math.min(100, Number.isFinite(value) ? value : 0));
    const severity = getResourceSeverity(clamped);

    const fillColor = !active
      ? 'bg-[#94A3B8]/50 dark:bg-[#475569]'
      : severity === 'danger'
        ? 'bg-[#DC2626] dark:bg-[#EF4444]'
        : severity === 'warning'
          ? 'bg-[#D97706] dark:bg-[#F59E0B]'
          : 'bg-[#4F46E5] dark:bg-[#6366F1]';

    const showShimmer = active && clamped > 1;

    return (
      <div
        className="relative h-2 w-full overflow-hidden rounded-full bg-[#E2E8F0] dark:bg-[#1B2638]"
        role="progressbar"
        aria-valuenow={Math.round(clamped)}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label="Disk utilization"
      >
        <motion.div
          className={cn(
            'h-full rounded-full transition-colors duration-300',
            fillColor,
            showShimmer && 'nx-bar-shimmer',
            showShimmer && severity !== 'normal' && 'nx-bar-shimmer-fast'
          )}
          initial={{ width: 0 }}
          animate={{ width: `${clamped}%` }}
          transition={
            prefersReducedMotion
              ? { duration: 0 }
              : { type: 'spring', stiffness: 105, damping: 20, mass: 0.7 }
          }
        />
        {/* Subtle 25 / 50 / 75% precision scale dividers */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-1/4 w-px bg-[#FFFFFF]/45 dark:bg-[#0B0F19]/55"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-1/2 w-px bg-[#FFFFFF]/45 dark:bg-[#0B0F19]/55"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-3/4 w-px bg-[#FFFFFF]/45 dark:bg-[#0B0F19]/55"
        />
      </div>
    );
  }
);
PrecisionDiskMeter.displayName = 'PrecisionDiskMeter';

interface NetworkRatioBarProps {
  up: number;
  down: number;
  active?: boolean;
}

/**
 * Dual-channel live TX/RX activity micro-bar comparing upload (indigo) vs download (emerald).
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
        className="mt-1.5 flex h-1 w-full overflow-hidden rounded-full bg-[#E2E8F0] dark:bg-[#1B2638]"
        aria-hidden="true"
      >
        {hasTraffic && (
          <>
            <motion.div
              className="h-full bg-[#4F46E5] dark:bg-[#6366F1]"
              initial={{ width: 0 }}
              animate={{ width: `${upRatio}%` }}
              transition={
                prefersReducedMotion
                  ? { duration: 0 }
                  : { type: 'spring', stiffness: 110, damping: 22 }
              }
            />
            <motion.div
              className="h-full bg-[#16A34A] dark:bg-[#22C55E]"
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

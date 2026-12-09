import React from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { cn } from '../../utils/cn';
import { formatPercent, getResourceSeverity } from '../../utils/telemetry';
import { AnimatedNumber } from './AnimatedNumber';

interface TelemetryGaugeProps {
  label: string;
  value: number;
  detail?: string;
  active?: boolean;
  size?: number;
  strokeWidth?: number;
  className?: string;
}

/**
 * Animated SVG radial gauge for live VPS CPU, Memory, Disk, and Swap utilization.
 */
export const TelemetryGauge: React.FC<TelemetryGaugeProps> = React.memo(
  ({
    label,
    value,
    detail,
    active = true,
    size = 84,
    strokeWidth = 6,
    className,
  }) => {
    const prefersReducedMotion = useReducedMotion();
    const clamped = Math.max(0, Math.min(100, Number.isFinite(value) ? value : 0));
    const severity = getResourceSeverity(clamped);

    const radius = (size - strokeWidth) / 2;
    const circumference = 2 * Math.PI * radius;
    const targetOffset = circumference - (clamped / 100) * circumference;

    const strokeClass =
      severity === 'danger'
        ? 'stroke-[#DC2626] dark:stroke-[#EF4444]'
        : severity === 'warning'
          ? 'stroke-[#D97706] dark:stroke-[#F59E0B]'
          : 'stroke-[#18181B] dark:stroke-[#E4E4E7]';

    const valueClass =
      severity === 'danger'
        ? 'text-[#DC2626] dark:text-[#EF4444]'
        : severity === 'warning'
          ? 'text-[#D97706] dark:text-[#F59E0B]'
          : 'text-[#171717] dark:text-[#F4F4F5]';

    return (
      <div
        className={cn(
          'flex flex-col items-center rounded-xl border border-[#E8E6E1] dark:border-[#27272A] bg-[#FAF9F7] dark:bg-[#111114] p-3 text-center',
          className
        )}
      >
        <div className="relative flex items-center justify-center" style={{ width: size, height: size }}>
          <svg
            width={size}
            height={size}
            viewBox={`0 0 ${size} ${size}`}
            className="-rotate-90"
            aria-hidden="true"
          >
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
                  : { type: 'spring', stiffness: 95, damping: 18, mass: 0.7 }
              }
              className={active ? strokeClass : 'stroke-[#A1A1AA]/40 dark:stroke-[#52525B]'}
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <AnimatedNumber
              value={clamped}
              format={(v) => formatPercent(v, 0)}
              className={cn('font-mono text-sm font-semibold leading-none', valueClass)}
            />
          </div>
        </div>

        <div className="mt-2 text-xs font-medium text-[#171717] dark:text-[#F4F4F5]">
          {label}
        </div>
        {detail && (
          <div className="mt-0.5 max-w-full truncate font-mono text-[10px] tabular-nums text-[#71717A] dark:text-[#A1A1AA]">
            {detail}
          </div>
        )}
      </div>
    );
  }
);
TelemetryGauge.displayName = 'TelemetryGauge';

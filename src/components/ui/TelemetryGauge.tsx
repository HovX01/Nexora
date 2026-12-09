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
          : 'stroke-[#4F46E5] dark:stroke-[#6366F1]';

    const valueClass =
      severity === 'danger'
        ? 'text-[#DC2626] dark:text-[#EF4444]'
        : severity === 'warning'
          ? 'text-[#D97706] dark:text-[#F59E0B]'
          : 'text-[#0F172A] dark:text-[#F1F5F9]';

    return (
      <div
        className={cn(
          'flex flex-col items-center rounded-lg border border-[#E2E8F0] dark:border-[#263247] bg-[#F8FAFC] dark:bg-[#101725] p-3 text-center',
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
                  : { type: 'spring', stiffness: 95, damping: 18, mass: 0.7 }
              }
              className={cn(
                strokeClass,
                active && clamped > 0 && 'drop-shadow-[0_0_6px_rgba(99,102,241,0.28)]'
              )}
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

        <div className="mt-2 text-xs font-medium text-[#0F172A] dark:text-[#F1F5F9]">
          {label}
        </div>
        {detail && (
          <div className="mt-0.5 max-w-full truncate font-mono text-[10px] tabular-nums text-[#64748B] dark:text-[#94A3B8]">
            {detail}
          </div>
        )}
      </div>
    );
  }
);
TelemetryGauge.displayName = 'TelemetryGauge';

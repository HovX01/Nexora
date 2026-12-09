import React from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { cn } from '../../utils/cn';
import { formatPercent, getResourceSeverity } from '../../utils/telemetry';
import { AnimatedNumber } from './AnimatedNumber';

interface ResourceProgressProps {
  label?: string;
  value: number; // 0-100
  detail?: string;
  compact?: boolean;
  showValue?: boolean;
  active?: boolean;
  className?: string;
}

export const ResourceProgress: React.FC<ResourceProgressProps> = ({
  label,
  value,
  detail,
  compact = false,
  showValue = false,
  active = true,
  className,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const clamped = Math.max(0, Math.min(100, Number.isFinite(value) ? value : 0));
  const severity = getResourceSeverity(clamped);

  const barColor =
    severity === 'danger'
      ? 'bg-[#DC2626] dark:bg-[#EF4444]'
      : severity === 'warning'
        ? 'bg-[#D97706] dark:bg-[#F59E0B]'
        : 'bg-[#18181B] dark:bg-[#E4E4E7]';

  const textColor =
    severity === 'danger'
      ? 'text-[#DC2626] dark:text-[#EF4444]'
      : severity === 'warning'
        ? 'text-[#D97706] dark:text-[#F59E0B]'
        : 'text-[#171717] dark:text-[#F4F4F5]';

  return (
    <div className={cn('w-full', className)}>
      {(label || showValue || !compact) && (
        <div
          className={cn(
            'flex items-baseline justify-between gap-2 text-xs',
            compact ? 'mb-1' : 'mb-1.5'
          )}
        >
          {label ? (
            <span className="font-medium text-[#71717A] dark:text-[#A1A1AA] truncate">
              {label}
            </span>
          ) : (
            <AnimatedNumber
              value={clamped}
              format={(v) => formatPercent(v)}
              className={cn('font-mono font-medium', textColor)}
            />
          )}
          <div className="flex items-baseline gap-2 shrink-0">
            {detail && (
              <span className="font-mono text-[11px] text-[#71717A] dark:text-[#A1A1AA] tabular-nums">
                {detail}
              </span>
            )}
            {label && (
              <AnimatedNumber
                value={clamped}
                format={(v) => formatPercent(v)}
                className={cn('font-mono font-semibold', textColor)}
              />
            )}
          </div>
        </div>
      )}
      <div
        className={cn(
          'relative w-full overflow-hidden rounded-full bg-[#E8E6E1] dark:bg-[#27272A]',
          compact ? 'h-[3px]' : 'h-1.5'
        )}
        role="progressbar"
        aria-valuenow={Math.round(clamped)}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={label ?? 'Resource utilization'}
      >
        <motion.div
          className={cn(
            'h-full rounded-full transition-colors duration-300',
            active ? barColor : 'bg-[#A1A1AA]/40 dark:bg-[#52525B]'
          )}
          initial={{ width: 0 }}
          animate={{ width: `${clamped}%` }}
          transition={
            prefersReducedMotion
              ? { duration: 0 }
              : { type: 'spring', stiffness: 110, damping: 20, mass: 0.7 }
          }
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-1/4 w-px bg-[#FFFFFF]/70 dark:bg-[#151518]/70"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-1/2 w-px bg-[#FFFFFF]/70 dark:bg-[#151518]/70"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-3/4 w-px bg-[#FFFFFF]/70 dark:bg-[#151518]/70"
        />
      </div>
    </div>
  );
};

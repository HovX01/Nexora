import React from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { cn } from '../../utils/cn';
import { AnimatedNumber } from '../ui/AnimatedNumber';

interface StatCardProps {
  title: string;
  value?: string;
  animatedValue?: number;
  valueFormatter?: (value: number) => string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
  tone?: 'default' | 'primary' | 'success' | 'warning' | 'danger';
  progress?: number;
  index?: number;
  className?: string;
}

export const StatCard: React.FC<StatCardProps> = React.memo(
  ({
    title,
    value,
    animatedValue,
    valueFormatter,
    subtitle,
    icon: Icon,
    tone = 'default',
    progress,
    index = 0,
    className,
  }) => {
    const prefersReducedMotion = useReducedMotion();

    const iconToneClass = {
      default: 'text-[#64748B] dark:text-[#94A3B8]',
      primary: 'text-[#4F46E5] dark:text-[#6366F1]',
      success: 'text-[#16A34A] dark:text-[#22C55E]',
      warning: 'text-[#D97706] dark:text-[#F59E0B]',
      danger: 'text-[#DC2626] dark:text-[#EF4444]',
    }[tone];

    const barToneClass = {
      default: 'bg-[#4F46E5] dark:bg-[#6366F1]',
      primary: 'bg-[#4F46E5] dark:bg-[#6366F1]',
      success: 'bg-[#16A34A] dark:bg-[#22C55E]',
      warning: 'bg-[#D97706] dark:bg-[#F59E0B]',
      danger: 'bg-[#DC2626] dark:bg-[#EF4444]',
    }[tone];

    const clampedProgress =
      typeof progress === 'number' && Number.isFinite(progress)
        ? Math.max(0, Math.min(100, progress))
        : null;

    return (
      <motion.div
        initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        whileHover={prefersReducedMotion ? undefined : { y: -2 }}
        transition={{
          duration: 0.24,
          delay: Math.min(index * 0.035, 0.25),
          ease: [0.16, 1, 0.3, 1],
        }}
        className={cn(
          'group relative flex flex-col justify-between overflow-hidden rounded-xl border border-[#E2E8F0] dark:border-[#263247] bg-[#FFFFFF] dark:bg-[#151E2D] p-4 transition-colors hover:border-[#CBD5E1] dark:hover:border-[#334460]',
          className
        )}
      >
        <div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[#64748B] dark:text-[#94A3B8] truncate">
              {title}
            </span>
            <Icon
              className={cn(
                'h-4 w-4 shrink-0 transition-transform duration-200 group-hover:scale-110',
                iconToneClass
              )}
              aria-hidden="true"
            />
          </div>
          <div className="mt-2.5 font-mono text-2xl font-semibold tracking-tight text-[#0F172A] dark:text-[#F1F5F9] tabular-nums">
            {typeof animatedValue === 'number' && valueFormatter ? (
              <AnimatedNumber value={animatedValue} format={valueFormatter} />
            ) : (
              value
            )}
          </div>
          <div className="mt-1.5 text-xs text-[#64748B] dark:text-[#94A3B8] truncate tabular-nums">
            {subtitle}
          </div>
        </div>

        {clampedProgress !== null && (
          <div
            className="mt-3 h-1 w-full overflow-hidden rounded-full bg-[#E2E8F0] dark:bg-[#1B2638]"
            aria-hidden="true"
          >
            <motion.div
              className={cn(
                'h-full rounded-full',
                barToneClass,
                clampedProgress > 1 && 'nx-bar-shimmer'
              )}
              initial={{ width: 0 }}
              animate={{ width: `${clampedProgress}%` }}
              transition={
                prefersReducedMotion
                  ? { duration: 0 }
                  : { type: 'spring', stiffness: 100, damping: 20 }
              }
            />
          </div>
        )}
      </motion.div>
    );
  }
);
StatCard.displayName = 'StatCard';

import React from 'react';
import type { TimeRangeHours } from '../../types/komari';
import { cn } from '../../utils/cn';

interface TimeRangeSelectorProps {
  value: TimeRangeHours;
  supportedRanges?: TimeRangeHours[];
  onChange: (hours: TimeRangeHours) => void;
  className?: string;
}

const LABELS: Record<TimeRangeHours, string> = {
  0: 'Live',
  1: '1h',
  6: '6h',
  24: '24h',
  168: '7d',
  720: '30d',
};

const FULL_LABELS: Record<TimeRangeHours, string> = {
  0: 'Real-time live stream',
  1: 'Last hour',
  6: 'Last 6 hours',
  24: 'Last 24 hours',
  168: 'Last 7 days',
  720: 'Last 30 days',
};

export const TimeRangeSelector: React.FC<TimeRangeSelectorProps> = ({
  value,
  supportedRanges = [0, 1, 6, 24, 168, 720],
  onChange,
  className,
}) => (
  <div
    role="group"
    aria-label="Chart time range"
    className={cn(
      'inline-flex items-center rounded-lg border border-[#E8E6E1] dark:border-[#27272A] bg-[#F1EFEA] dark:bg-[#151518] p-0.5',
      className
    )}
  >
    {supportedRanges.map((range) => {
      const active = value === range;
      return (
        <button
          key={range}
          type="button"
          onClick={() => onChange(range)}
          aria-pressed={active}
          title={FULL_LABELS[range]}
          className={cn(
            'rounded-md px-2.5 py-1 text-xs font-medium font-mono tabular-nums transition-colors cursor-pointer whitespace-nowrap',
            active
              ? 'bg-[#FFFFFF] dark:bg-[#27272A] text-[#171717] dark:text-[#F4F4F5] shadow-2xs'
              : 'text-[#71717A] dark:text-[#A1A1AA] hover:text-[#171717] dark:hover:text-[#F4F4F5]'
          )}
        >
          {LABELS[range]}
        </button>
      );
    })}
  </div>
);

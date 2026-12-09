import React from 'react';
import { cn } from '../../utils/cn';

interface NexoraLogoProps {
  collapsed?: boolean;
  showTagline?: boolean;
  tagline?: string;
  className?: string;
}

export const NexoraLogo: React.FC<NexoraLogoProps> = ({
  collapsed = false,
  showTagline = false,
  tagline = 'Infrastructure at a Glance.',
  className,
}) => {
  return (
    <div className={cn('flex items-center gap-2.5 select-none', className)}>
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#4F46E5] dark:bg-[#6366F1] text-white shadow-xs">
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M4.5 18.5V5.5L12 13V5.5M12 18.5L19.5 11V18.5"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <rect x="17.5" y="4.5" width="3" height="3" rx="0.75" fill="currentColor" />
        </svg>
      </div>
      {!collapsed && (
        <div className="min-w-0">
          <div className="text-[15px] font-bold tracking-tight text-[#0F172A] dark:text-[#F1F5F9] leading-none whitespace-nowrap">
            Nexora
          </div>
          {showTagline && (
            <div className="mt-1 text-[11px] font-medium text-[#64748B] dark:text-[#94A3B8] truncate">
              {tagline}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

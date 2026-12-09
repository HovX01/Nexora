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
    <div className={cn('flex items-center gap-2 select-none', className)}>
      <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-[#18181B] dark:bg-[#F4F4F5] text-white dark:text-[#0E0E10]">
        <svg
          width="15"
          height="15"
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
          <div className="text-[15px] font-bold tracking-tight text-[#171717] dark:text-[#F4F4F5] leading-none whitespace-nowrap">
            Nexora
          </div>
          {showTagline && (
            <div className="mt-0.5 text-[11px] font-medium text-[#71717A] dark:text-[#A1A1AA] truncate">
              {tagline}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

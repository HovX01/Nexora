import React from 'react';
import {
  ChevronRight,
  ExternalLink,
  RefreshCw,
  ShieldCheck,
  User,
} from 'lucide-react';
import type { KomariMeResponse, ThemeMode } from '../../types/komari';
import { cn } from '../../utils/cn';
import { Button } from '../ui/Button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '../ui/DropdownMenu';
import { ThemeToggle } from '../ui/FeedbackStates';
import { NexoraLogo } from '../ui/NexoraLogo';

interface TopbarProps {
  tagline?: string;
  selectedServerName?: string | null;
  onBackToOverview?: () => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  onRefresh: () => void;
  refreshing: boolean;
  me: KomariMeResponse;
  isAdmin: boolean;
}

export const Topbar: React.FC<TopbarProps> = ({
  tagline,
  selectedServerName,
  onBackToOverview,
  theme,
  onToggleTheme,
  onRefresh,
  refreshing,
  me,
  isAdmin,
}) => {
  const isSignedIn = isAdmin;

  return (
    <header className="relative z-30 h-14 shrink-0 border-b border-[#E2E8F0] dark:border-[#263247] bg-[#FFFFFF]/95 dark:bg-[#101725]/95 backdrop-blur-sm">
      <div className="mx-auto flex h-full w-full max-w-[1440px] items-center justify-between gap-4 px-4 lg:px-6">
        {/* Left: Nexora brand + optional server detail breadcrumb */}
        <div className="flex min-w-0 items-center gap-2.5">
          <button
            type="button"
            onClick={() => onBackToOverview?.()}
            aria-label="Nexora Overview"
            className="flex items-center text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5] dark:focus-visible:ring-[#6366F1] rounded-lg cursor-pointer"
          >
            <NexoraLogo showTagline tagline={tagline} />
          </button>

          {selectedServerName && (
            <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-1.5 text-sm">
              <ChevronRight
                className="h-3.5 w-3.5 shrink-0 text-[#94A3B8] dark:text-[#475569]"
                aria-hidden="true"
              />
              <button
                type="button"
                onClick={() => onBackToOverview?.()}
                className="hidden sm:inline font-medium text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F1F5F9] transition-colors cursor-pointer whitespace-nowrap"
              >
                Overview
              </button>
              <ChevronRight
                className="hidden sm:inline h-3.5 w-3.5 shrink-0 text-[#94A3B8] dark:text-[#475569]"
                aria-hidden="true"
              />
              <span className="truncate font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                {selectedServerName}
              </span>
            </nav>
          )}
        </div>

        {/* Right: Compact utility controls */}
        <div className="flex items-center gap-1.5 shrink-0">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={onRefresh}
            aria-label="Refresh monitoring data"
            title="Refresh monitoring data"
            disabled={refreshing}
          >
            <RefreshCw
              className={cn(
                'h-4 w-4 text-[#64748B] dark:text-[#94A3B8]',
                refreshing && 'animate-spin text-[#4F46E5] dark:text-[#6366F1]'
              )}
            />
          </Button>

          <ThemeToggle theme={theme} onToggle={onToggleTheme} />

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                aria-label="Account menu"
                className="ml-1 flex h-9 items-center gap-2 rounded-lg border border-[#E2E8F0] dark:border-[#263247] bg-[#F8FAFC] dark:bg-[#1B2638] px-2.5 text-xs font-medium text-[#0F172A] dark:text-[#F1F5F9] hover:bg-[#F1F5F9] dark:hover:bg-[#233148] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                {isSignedIn ? (
                  <ShieldCheck className="h-3.5 w-3.5 text-[#4F46E5] dark:text-[#6366F1] shrink-0" />
                ) : (
                  <User className="h-3.5 w-3.5 text-[#64748B] dark:text-[#94A3B8] shrink-0" />
                )}
                <span className="hidden sm:inline max-w-[100px] truncate">
                  {isSignedIn ? me.username : 'Guest'}
                </span>
              </button>
            </DropdownMenuTrigger>

            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuLabel>
                <div className="font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                  {isSignedIn ? me.username : 'Public Status View'}
                </div>
                <div className="mt-0.5 text-[11px] font-normal text-[#64748B] dark:text-[#94A3B8]">
                  {isSignedIn ? 'Komari session active' : 'Read-only monitoring display'}
                </div>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem asChild>
                <a href="/admin" className="flex w-full items-center gap-2">
                  <ExternalLink className="h-4 w-4 text-[#4F46E5] dark:text-[#6366F1]" />
                  <span>Komari Admin Panel</span>
                </a>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </header>
  );
};

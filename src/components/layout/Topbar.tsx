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
    <header className="relative z-30 h-14 shrink-0 border-b border-[#E8E6E1] dark:border-[#27272A] bg-[#F7F6F3]/95 dark:bg-[#0E0E10]/95 backdrop-blur-sm">
      <div className="mx-auto flex h-full w-full max-w-[1440px] items-center justify-between gap-4 px-4 lg:px-8">
        {/* Left: Nexora brand + optional server detail breadcrumb */}
        <div className="flex min-w-0 items-center gap-2.5">
          <button
            type="button"
            onClick={() => onBackToOverview?.()}
            aria-label="Nexora Overview"
            className="flex items-center text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#18181B]/30 dark:focus-visible:ring-[#F4F4F5]/30 rounded-lg cursor-pointer"
          >
            <NexoraLogo showTagline={false} tagline={tagline} />
          </button>

          {selectedServerName && (
            <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-1.5 text-sm">
              <ChevronRight
                className="h-3.5 w-3.5 shrink-0 text-[#A1A1AA] dark:text-[#52525B]"
                aria-hidden="true"
              />
              <button
                type="button"
                onClick={() => onBackToOverview?.()}
                className="hidden sm:inline font-medium text-[#71717A] dark:text-[#A1A1AA] hover:text-[#171717] dark:hover:text-[#F4F4F5] transition-colors cursor-pointer whitespace-nowrap"
              >
                Overview
              </button>
              <ChevronRight
                className="hidden sm:inline h-3.5 w-3.5 shrink-0 text-[#A1A1AA] dark:text-[#52525B]"
                aria-hidden="true"
              />
              <span className="truncate font-semibold text-[#171717] dark:text-[#F4F4F5]">
                {selectedServerName}
              </span>
            </nav>
          )}
        </div>

        {/* Right: Minimal utility controls */}
        <div className="flex items-center gap-1 shrink-0">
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
                'h-4 w-4 text-[#71717A] dark:text-[#A1A1AA]',
                refreshing && 'animate-spin text-[#171717] dark:text-[#F4F4F5]'
              )}
            />
          </Button>

          <ThemeToggle theme={theme} onToggle={onToggleTheme} />

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                aria-label="Account menu"
                className="ml-1 flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-[#52525B] dark:text-[#A1A1AA] hover:bg-[#ECEAE4] dark:hover:bg-[#1D1D22] hover:text-[#171717] dark:hover:text-[#F4F4F5] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                {isSignedIn ? (
                  <ShieldCheck className="h-3.5 w-3.5 text-[#171717] dark:text-[#F4F4F5] shrink-0" />
                ) : (
                  <User className="h-3.5 w-3.5 shrink-0" />
                )}
                <span className="hidden sm:inline max-w-[100px] truncate">
                  {isSignedIn ? me.username : 'Sign in'}
                </span>
              </button>
            </DropdownMenuTrigger>

            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuLabel>
                <div className="font-semibold text-[#171717] dark:text-[#F4F4F5]">
                  {isSignedIn ? me.username : 'Public Status View'}
                </div>
                <div className="mt-0.5 text-[11px] font-normal text-[#71717A] dark:text-[#A1A1AA]">
                  {isSignedIn ? 'Komari session active' : 'Read-only monitoring display'}
                </div>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem asChild>
                <a href="/admin" className="flex w-full items-center gap-2">
                  <ExternalLink className="h-4 w-4 text-[#71717A] dark:text-[#A1A1AA]" />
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

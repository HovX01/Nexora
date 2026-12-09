import React from 'react';
import { AlertCircle, Moon, Search, Sun, X } from 'lucide-react';
import { cn } from '../../utils/cn';
import type { ThemeMode } from '../../types/komari';
import { Button } from './Button';

interface PageHeaderProps {
  title: string;
  description?: string;
  actions?: React.ReactNode;
  className?: string;
}

export const PageHeader: React.FC<PageHeaderProps> = ({
  title,
  description,
  actions,
  className,
}) => (
  <div
    className={cn(
      'flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between',
      className
    )}
  >
    <div className="min-w-0">
      <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#171717] dark:text-[#F4F4F5] [text-wrap:balance]">
        {title}
      </h1>
      {description && (
        <p className="mt-1 text-sm text-[#71717A] dark:text-[#A1A1AA]">{description}</p>
      )}
    </div>
    {actions && <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>}
  </div>
);

interface SearchBarProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  ariaLabel?: string;
  shortcutHint?: string;
  inputRef?: React.RefObject<HTMLInputElement | null>;
  className?: string;
}

export const SearchBar: React.FC<SearchBarProps> = ({
  value,
  onChange,
  placeholder = 'Search',
  ariaLabel = 'Search servers',
  shortcutHint,
  inputRef,
  className,
}) => (
  <div className={cn('relative flex items-center', className)}>
    <Search
      className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-[#A1A1AA] dark:text-[#71717A]"
      aria-hidden="true"
    />
    <input
      ref={inputRef}
      type="search"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      aria-label={ariaLabel}
      className="h-9 w-full rounded-lg border border-[#E8E6E1] dark:border-[#27272A] bg-[#FFFFFF] dark:bg-[#151518] pl-8.5 pr-8 text-xs sm:text-sm text-[#171717] dark:text-[#F4F4F5] placeholder:text-[#A1A1AA] dark:placeholder:text-[#71717A] hover:border-[#D4D2CC] dark:hover:border-[#3F3F46] focus:outline-none focus:border-[#18181B] dark:focus:border-[#A1A1AA] transition-colors"
    />
    {value ? (
      <button
        type="button"
        onClick={() => onChange('')}
        aria-label="Clear search"
        className="absolute right-2 rounded p-1 text-[#71717A] hover:text-[#171717] dark:text-[#A1A1AA] dark:hover:text-[#F4F4F5] cursor-pointer"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    ) : shortcutHint ? (
      <kbd
        aria-hidden="true"
        className="pointer-events-none absolute right-2.5 hidden sm:inline-flex h-5 min-w-5 items-center justify-center rounded border border-[#E8E6E1] dark:border-[#27272A] bg-[#F7F6F3] dark:bg-[#1D1D22] px-1 font-mono text-[10px] text-[#71717A] dark:text-[#A1A1AA]"
      >
        {shortcutHint}
      </kbd>
    ) : null}
  </div>
);

interface ThemeToggleProps {
  theme: ThemeMode;
  onToggle: () => void;
}

export const ThemeToggle: React.FC<ThemeToggleProps> = ({ theme, onToggle }) => (
  <Button
    type="button"
    variant="ghost"
    size="icon"
    onClick={onToggle}
    aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
    title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
  >
    {theme === 'dark' ? (
      <Sun className="h-4 w-4 text-[#A1A1AA] hover:text-[#F4F4F5]" />
    ) : (
      <Moon className="h-4 w-4 text-[#71717A] hover:text-[#171717]" />
    )}
  </Button>
);

interface EmptyStateProps {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  className?: string;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon: Icon,
  title,
  description,
  actionLabel,
  onAction,
  className,
}) => (
  <div
    className={cn(
      'flex flex-col items-center justify-center rounded-xl border border-dashed border-[#E8E6E1] dark:border-[#27272A] bg-[#FFFFFF]/70 dark:bg-[#151518]/70 px-6 py-12 text-center',
      className
    )}
  >
    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#F1EFEA] dark:bg-[#1D1D22] text-[#71717A] dark:text-[#A1A1AA]">
      <Icon className="h-5 w-5" aria-hidden="true" />
    </div>
    <h3 className="mt-3.5 text-sm font-semibold text-[#171717] dark:text-[#F4F4F5]">{title}</h3>
    <p className="mt-1 max-w-sm text-xs sm:text-sm text-[#71717A] dark:text-[#A1A1AA]">
      {description}
    </p>
    {actionLabel && onAction && (
      <Button type="button" variant="secondary" size="sm" onClick={onAction} className="mt-4">
        {actionLabel}
      </Button>
    )}
  </div>
);

interface ErrorBannerProps {
  message: string;
  onRetry?: () => void;
  className?: string;
}

export const ErrorBanner: React.FC<ErrorBannerProps> = ({ message, onRetry, className }) => (
  <div
    role="alert"
    className={cn(
      'flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-[#DC2626]/30 dark:border-[#EF4444]/30 bg-[#DC2626]/5 dark:bg-[#EF4444]/10 px-4 py-3 text-sm text-[#DC2626] dark:text-[#EF4444]',
      className
    )}
  >
    <div className="flex items-center gap-2.5">
      <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span>{message}</span>
    </div>
    {onRetry && (
      <Button type="button" variant="outlineDanger" size="sm" onClick={onRetry}>
        Retry
      </Button>
    )}
  </div>
);

export const LoadingSkeleton: React.FC<{
  className?: string;
  style?: React.CSSProperties;
}> = ({ className, style }) => (
  <div
    style={style}
    className={cn(
      'animate-pulse rounded-lg bg-[#ECEAE4] dark:bg-[#1D1D22]',
      className
    )}
    aria-hidden="true"
  />
);

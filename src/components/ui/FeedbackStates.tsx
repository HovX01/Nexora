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
      <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#0F172A] dark:text-[#F1F5F9] [text-wrap:balance]">
        {title}
      </h1>
      {description && (
        <p className="mt-1 text-sm text-[#64748B] dark:text-[#94A3B8]">{description}</p>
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
  className?: string;
}

export const SearchBar: React.FC<SearchBarProps> = ({
  value,
  onChange,
  placeholder = 'Search servers, IP, region...',
  ariaLabel = 'Search servers',
  className,
}) => (
  <div className={cn('relative flex items-center', className)}>
    <Search
      className="pointer-events-none absolute left-3 h-4 w-4 text-[#64748B] dark:text-[#94A3B8]"
      aria-hidden="true"
    />
    <input
      type="search"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      aria-label={ariaLabel}
      className="h-9 w-full rounded-lg border border-[#E2E8F0] dark:border-[#263247] bg-[#FFFFFF] dark:bg-[#1B2638] pl-9 pr-8 text-sm text-[#0F172A] dark:text-[#F1F5F9] placeholder:text-[#64748B] dark:placeholder:text-[#94A3B8] focus:outline-none focus:ring-2 focus:ring-[#4F46E5] dark:focus:ring-[#6366F1] transition-colors"
    />
    {value && (
      <button
        type="button"
        onClick={() => onChange('')}
        aria-label="Clear search"
        className="absolute right-2 rounded p-1 text-[#64748B] hover:text-[#0F172A] dark:text-[#94A3B8] dark:hover:text-[#F1F5F9] cursor-pointer"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    )}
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
      <Sun className="h-4 w-4 text-[#94A3B8] hover:text-[#F1F5F9]" />
    ) : (
      <Moon className="h-4 w-4 text-[#64748B] hover:text-[#0F172A]" />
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
      'flex flex-col items-center justify-center rounded-xl border border-dashed border-[#E2E8F0] dark:border-[#263247] bg-[#FFFFFF]/60 dark:bg-[#151E2D]/60 px-6 py-12 text-center',
      className
    )}
  >
    <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-[#F1F5F9] dark:bg-[#1B2638] text-[#64748B] dark:text-[#94A3B8]">
      <Icon className="h-5 w-5" aria-hidden="true" />
    </div>
    <h3 className="mt-4 text-sm font-semibold text-[#0F172A] dark:text-[#F1F5F9]">{title}</h3>
    <p className="mt-1 max-w-sm text-sm text-[#64748B] dark:text-[#94A3B8]">{description}</p>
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
      'animate-pulse rounded-lg bg-[#E2E8F0] dark:bg-[#1B2638]',
      className
    )}
    aria-hidden="true"
  />
);

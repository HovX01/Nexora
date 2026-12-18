import React, { useEffect, useMemo, useRef, useState } from 'react';
import { LayoutGrid, List, Server as ServerIcon } from 'lucide-react';
import type {
  NodeNetSample,
  NodeStealSummary,
  PingTaskSummary,
  ServerOverviewItem,
  ServerSortField,
  ServerStatusFilter,
  ServerViewMode,
  SortDirection,
} from '../../types/komari';
import { cn } from '../../utils/cn';
import { filterAndSortServers } from '../../utils/telemetry';
import { Button } from '../ui/Button';
import { EmptyState, LoadingSkeleton, SearchBar } from '../ui/FeedbackStates';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../ui/Select';
import { ServerCard } from './ServerCard';
import { ServerTable } from './ServerTable';

interface ServerDirectoryProps {
  servers: ServerOverviewItem[];
  nodeNetHistory?: Record<string, NodeNetSample[]>;
  nodePingSummaries?: Record<string, PingTaskSummary[]>;
  nodeStealSummaries?: Record<string, NodeStealSummary>;
  groups: string[];
  tags: string[];
  regionCode?: string;
  onClearRegion?: () => void;
  loading?: boolean;
  showPrivateIp?: boolean;
  showPrice?: boolean;
  showTags?: boolean;
  offlineNodesLast?: boolean;
  defaultViewMode?: ServerViewMode;
  pageSize?: number;
  initialGroup?: string;
  onSelectServer: (uuid: string) => void;
}

export const ServerDirectory: React.FC<ServerDirectoryProps> = ({
  servers,
  nodeNetHistory = {},
  nodePingSummaries = {},
  nodeStealSummaries = {},
  groups,
  tags,
  regionCode = 'all',
  onClearRegion,
  loading = false,
  showPrivateIp = false,
  showPrice = true,
  showTags = true,
  offlineNodesLast = false,
  defaultViewMode = 'cards',
  pageSize = 24,
  initialGroup = 'all',
  onSelectServer,
}) => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<ServerStatusFilter>('all');
  const [groupFilter, setGroupFilter] = useState<string>(initialGroup);
  const [tagFilter, setTagFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<ServerSortField>('default');
  const [sortDir, setSortDir] = useState<SortDirection>('asc');
  const [viewMode, setViewMode] = useState<ServerViewMode>(defaultViewMode);
  const [page, setPage] = useState(1);

  const searchInputRef = useRef<HTMLInputElement | null>(null);

  // Press '/' anywhere outside inputs to jump straight into search
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }
      e.preventDefault();
      searchInputRef.current?.focus();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Reset pagination when external region filter changes
  useEffect(() => {
    setPage(1);
  }, [regionCode]);

  const filteredServers = useMemo(
    () =>
      filterAndSortServers(servers, {
        search,
        status: statusFilter,
        group: groupFilter,
        tag: tagFilter,
        regionCode,
        sortBy,
        sortDir,
        offlineNodesLast,
      }),
    [
      servers,
      search,
      statusFilter,
      groupFilter,
      tagFilter,
      regionCode,
      sortBy,
      sortDir,
      offlineNodesLast,
    ]
  );

  const totalPages = Math.max(1, Math.ceil(filteredServers.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pagedServers = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredServers.slice(start, start + pageSize);
  }, [filteredServers, safePage, pageSize]);

  const handleSort = (field: ServerSortField) => {
    if (sortBy === field) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(field);
      setSortDir(field === 'name' ? 'asc' : 'desc');
    }
    setPage(1);
  };

  const handleSelectTag = (tag: string) => {
    setTagFilter((prev) => (prev === tag ? 'all' : tag));
    setPage(1);
  };

  const resetFilters = () => {
    setSearch('');
    setStatusFilter('all');
    setGroupFilter('all');
    setTagFilter('all');
    onClearRegion?.();
    setPage(1);
  };

  return (
    <div className="space-y-4">
      {/* Clean single-row Toolbar */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-1 flex-wrap items-center gap-2.5 min-w-0">
          <SearchBar
            inputRef={searchInputRef}
            value={search}
            onChange={(val) => {
              setSearch(val);
              setPage(1);
            }}
            placeholder="Search"
            shortcutHint="/"
            className="w-full sm:w-[230px]"
          />

          {/* Compact Status Filter */}
          <div
            role="group"
            aria-label="Filter by server status"
            className="inline-flex items-center rounded-lg border border-[#E8E6E1] dark:border-[#27272A] bg-[#F1EFEA] dark:bg-[#151518] p-0.5 shrink-0"
          >
            {(['all', 'online', 'offline'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => {
                  setStatusFilter(st);
                  setPage(1);
                }}
                aria-pressed={statusFilter === st}
                className={cn(
                  'rounded-md px-2.5 py-1 text-xs font-medium capitalize transition-colors cursor-pointer whitespace-nowrap',
                  statusFilter === st
                    ? 'bg-[#FFFFFF] dark:bg-[#27272A] text-[#171717] dark:text-[#F4F4F5] shadow-2xs'
                    : 'text-[#71717A] dark:text-[#A1A1AA] hover:text-[#171717] dark:hover:text-[#F4F4F5]'
                )}
              >
                {st}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {/* Group Select */}
          {groups.length > 0 && (
            <div className="w-[148px] shrink-0">
              <Select
                value={groupFilter}
                onValueChange={(v) => {
                  setGroupFilter(v);
                  setPage(1);
                }}
              >
                <SelectTrigger aria-label="Filter by server group">
                  <SelectValue placeholder="All groups" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All groups</SelectItem>
                  {groups.map((grp) => (
                    <SelectItem key={grp} value={grp}>
                      {grp}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          {/* Tag Select */}
          {showTags && tags.length > 0 && (
            <div className="w-[132px] shrink-0">
              <Select
                value={tagFilter}
                onValueChange={(v) => {
                  setTagFilter(v);
                  setPage(1);
                }}
              >
                <SelectTrigger aria-label="Filter by node tag">
                  <SelectValue placeholder="All tags" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All tags</SelectItem>
                  {tags.map((tag) => (
                    <SelectItem key={tag} value={tag}>
                      #{tag}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          {/* Sort Select */}
          <div className="w-[142px] shrink-0">
            <Select
              value={sortBy}
              onValueChange={(v) => {
                setSortBy(v as ServerSortField);
                setSortDir(v === 'name' || v === 'default' ? 'asc' : 'desc');
                setPage(1);
              }}
            >
              <SelectTrigger aria-label="Sort servers by">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="default">Default order</SelectItem>
                <SelectItem value="name">Sort: Name</SelectItem>
                <SelectItem value="price">Sort: Price</SelectItem>
                <SelectItem value="cpu">Sort: CPU</SelectItem>
                <SelectItem value="memory">Sort: RAM</SelectItem>
                <SelectItem value="disk">Sort: Disk</SelectItem>
                <SelectItem value="network">Sort: Network</SelectItem>
                <SelectItem value="load">Sort: Load</SelectItem>
                <SelectItem value="uptime">Sort: Uptime</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Desktop View Toggle (Grid / Table) */}
          <div
            role="group"
            aria-label="View layout"
            className="hidden md:inline-flex items-center rounded-lg border border-[#E8E6E1] dark:border-[#27272A] bg-[#F1EFEA] dark:bg-[#151518] p-0.5 shrink-0"
          >
            <button
              type="button"
              onClick={() => setViewMode('cards')}
              aria-label="Card grid view"
              aria-pressed={viewMode === 'cards'}
              className={cn(
                'rounded-md p-1.5 transition-colors cursor-pointer',
                viewMode === 'cards'
                  ? 'bg-[#FFFFFF] dark:bg-[#27272A] text-[#171717] dark:text-[#F4F4F5] shadow-2xs'
                  : 'text-[#71717A] dark:text-[#A1A1AA] hover:text-[#171717] dark:hover:text-[#F4F4F5]'
              )}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('table')}
              aria-label="Table view"
              aria-pressed={viewMode === 'table'}
              className={cn(
                'rounded-md p-1.5 transition-colors cursor-pointer',
                viewMode === 'table'
                  ? 'bg-[#FFFFFF] dark:bg-[#27272A] text-[#171717] dark:text-[#F4F4F5] shadow-2xs'
                  : 'text-[#71717A] dark:text-[#A1A1AA] hover:text-[#171717] dark:hover:text-[#F4F4F5]'
              )}
            >
              <List className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Results */}
      {loading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {Array.from({ length: 8 }).map((_, idx) => (
            <LoadingSkeleton key={idx} className="h-[252px] rounded-xl" />
          ))}
        </div>
      ) : pagedServers.length === 0 ? (
        <EmptyState
          icon={ServerIcon}
          title="No matching servers"
          description="No monitored nodes matched your current search or filter criteria."
          actionLabel="Clear filters"
          onAction={resetFilters}
        />
      ) : (
        <>
          <div className={cn(viewMode === 'table' ? 'hidden md:block' : 'hidden')}>
            <ServerTable
              servers={pagedServers}
              showPrivateIp={showPrivateIp}
              showPrice={showPrice}
              showTags={showTags}
              sortBy={sortBy}
              sortDir={sortDir}
              onSort={handleSort}
              onSelect={onSelectServer}
              onSelectTag={showTags ? handleSelectTag : undefined}
            />
          </div>

          <div
            className={cn(
              'grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4',
              viewMode === 'table' && 'md:hidden'
            )}
          >
            {pagedServers.map((item) => (
              <ServerCard
                key={item.node.uuid}
                item={item}
                netSamples={nodeNetHistory[item.node.uuid] ?? []}
                pingSummaries={nodePingSummaries[item.node.uuid] ?? []}
                stealSummary={nodeStealSummaries[item.node.uuid] ?? null}
                showPrivateIp={showPrivateIp}
                showPrice={showPrice}
                showTags={showTags}
                onSelect={onSelectServer}
              />
            ))}
          </div>

          {/* Pagination footer */}
          {filteredServers.length > pageSize && (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1 text-xs text-[#71717A] dark:text-[#A1A1AA]">
              <span className="font-mono tabular-nums">
                Showing {(safePage - 1) * pageSize + 1}–
                {Math.min(safePage * pageSize, filteredServers.length)} of{' '}
                {filteredServers.length} servers
              </span>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  Previous
                </Button>
                <span className="font-mono tabular-nums px-1">
                  {safePage} / {totalPages}
                </span>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};

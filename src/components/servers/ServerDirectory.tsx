import React, { useMemo, useState } from 'react';
import { LayoutGrid, List, Server as ServerIcon } from 'lucide-react';
import type {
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
  groups: string[];
  tags: string[];
  loading?: boolean;
  showPrivateIp?: boolean;
  showPrice?: boolean;
  showTags?: boolean;
  defaultViewMode?: ServerViewMode;
  pageSize?: number;
  initialGroup?: string;
  onSelectServer: (uuid: string) => void;
}

export const ServerDirectory: React.FC<ServerDirectoryProps> = ({
  servers,
  groups,
  tags,
  loading = false,
  showPrivateIp = false,
  showPrice = true,
  showTags = true,
  defaultViewMode = 'table',
  pageSize = 6,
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

  const filteredServers = useMemo(
    () =>
      filterAndSortServers(servers, {
        search,
        status: statusFilter,
        group: groupFilter,
        tag: tagFilter,
        sortBy,
        sortDir,
      }),
    [servers, search, statusFilter, groupFilter, tagFilter, sortBy, sortDir]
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
    setPage(1);
  };

  return (
    <div className="space-y-4">
      {/* Toolbar — fixed-width dropdown slots keep controls rock-solid on selection */}
      <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <div className="flex flex-1 flex-col gap-2.5 sm:flex-row sm:items-center min-w-0">
          <SearchBar
            value={search}
            onChange={(val) => {
              setSearch(val);
              setPage(1);
            }}
            placeholder="Search servers, CPU, tags..."
            className="w-full sm:max-w-[272px]"
          />

          {/* Status Segmented Control */}
          <div
            role="group"
            aria-label="Filter by server status"
            className="inline-flex items-center rounded-lg border border-[#E2E8F0] dark:border-[#263247] bg-[#F8FAFC] dark:bg-[#101725] p-0.5 self-start sm:self-auto shrink-0"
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
                  'rounded-md px-3 py-1.5 text-xs font-medium capitalize transition-colors cursor-pointer whitespace-nowrap',
                  statusFilter === st
                    ? 'bg-[#FFFFFF] dark:bg-[#1B2638] text-[#0F172A] dark:text-[#F1F5F9] shadow-xs'
                    : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F1F5F9]'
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
            <div className="w-[158px] shrink-0">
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
            <div className="w-[144px] shrink-0">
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
          <div className="w-[144px] shrink-0">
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
                <SelectItem value="default">Sort: Fixed</SelectItem>
                <SelectItem value="name">Sort: Name</SelectItem>
                <SelectItem value="price">Sort: Price</SelectItem>
                <SelectItem value="cpu">Sort: CPU</SelectItem>
                <SelectItem value="memory">Sort: Memory</SelectItem>
                <SelectItem value="disk">Sort: Disk</SelectItem>
                <SelectItem value="network">Sort: Network</SelectItem>
                <SelectItem value="load">Sort: Load</SelectItem>
                <SelectItem value="uptime">Sort: Uptime</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Desktop View Toggle */}
          <div
            role="group"
            aria-label="View layout"
            className="hidden md:inline-flex items-center rounded-lg border border-[#E2E8F0] dark:border-[#263247] bg-[#F8FAFC] dark:bg-[#101725] p-0.5 shrink-0"
          >
            <button
              type="button"
              onClick={() => setViewMode('table')}
              aria-label="Table view"
              aria-pressed={viewMode === 'table'}
              className={cn(
                'rounded-md p-1.5 transition-colors cursor-pointer',
                viewMode === 'table'
                  ? 'bg-[#FFFFFF] dark:bg-[#1B2638] text-[#0F172A] dark:text-[#F1F5F9] shadow-xs'
                  : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F1F5F9]'
              )}
            >
              <List className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('cards')}
              aria-label="Card grid view"
              aria-pressed={viewMode === 'cards'}
              className={cn(
                'rounded-md p-1.5 transition-colors cursor-pointer',
                viewMode === 'cards'
                  ? 'bg-[#FFFFFF] dark:bg-[#1B2638] text-[#0F172A] dark:text-[#F1F5F9] shadow-xs'
                  : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F1F5F9]'
              )}
            >
              <LayoutGrid className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Results */}
      {loading ? (
        <div className="space-y-2.5 rounded-xl border border-[#E2E8F0] dark:border-[#263247] bg-[#FFFFFF] dark:bg-[#151E2D] p-4">
          {Array.from({ length: 5 }).map((_, idx) => (
            <LoadingSkeleton key={idx} className="h-11 w-full" />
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
              'grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3',
              viewMode === 'table' && 'md:hidden'
            )}
          >
            {pagedServers.map((item) => (
              <ServerCard
                key={item.node.uuid}
                item={item}
                showPrivateIp={showPrivateIp}
                showPrice={showPrice}
                showTags={showTags}
                onSelect={onSelectServer}
              />
            ))}
          </div>

          {/* Pagination footer */}
          {filteredServers.length > pageSize && (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1 text-xs text-[#64748B] dark:text-[#94A3B8]">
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

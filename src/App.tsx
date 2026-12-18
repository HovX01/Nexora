import React, { useCallback, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Toaster, toast } from 'sonner';
import { Topbar } from './components/layout/Topbar';
import { ErrorBanner } from './components/ui/FeedbackStates';
import { useKomariData } from './hooks/useKomariData';
import { useTheme } from './hooks/useTheme';
import { OverviewPage } from './pages/OverviewPage';
import { ServerDetailsPage } from './pages/ServerDetailsPage';
import { canViewExpenseSummary } from './utils/telemetry';

export default function App() {
  const {
    publicSettings,
    me,
    servers,
    fleetStats,
    expenseSummary,
    regions,
    nodeNetHistory,
    fleetNetHistory,
    nodePingSummaries,
    nodeStealSummaries,
    groups,
    tags,
    loading,
    refreshing,
    error,
    lastUpdated,
    reloadAll,
  } = useKomariData();

  const { theme, toggleTheme } = useTheme('light');

  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const [selectedServerUuid, setSelectedServerUuid] = useState<string | null>(null);

  const handleBackToOverview = useCallback(() => {
    setSelectedServerUuid(null);
    scrollContainerRef.current?.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const handleSelectServer = useCallback((uuid: string) => {
    setSelectedServerUuid(uuid);
    scrollContainerRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleRefresh = useCallback(async () => {
    await reloadAll(false);
    toast.success('Monitoring data refreshed');
  }, [reloadAll]);

  const selectedServer = selectedServerUuid
    ? servers.find((s) => s.node.uuid === selectedServerUuid) ?? null
    : null;

  const baseRanges = publicSettings?.supported_time_ranges ?? [1, 6, 24, 168, 720];
  const supportedRanges = baseRanges.includes(0) ? baseRanges : ([0, ...baseRanges] as const);
  const themeSettings = publicSettings?.theme_settings;
  const tagline = themeSettings?.brandTagline ?? 'Infrastructure at a Glance.';
  const defaultViewMode = themeSettings?.defaultServerView ?? 'cards';
  const earthViewMode = themeSettings?.earthViewMode ?? 'earth';
  const offlineNodesLast = Boolean(themeSettings?.offlineNodesLast);
  const showLatencyMonitor = themeSettings?.showLatencyMonitor !== false;
  const enableCpuSteal = themeSettings?.enableCpuSteal !== false;
  const cpuStealMultiplier = themeSettings?.cpuStealMultiplier ?? 10;
  const cpuStealDefaultVisible = themeSettings?.cpuStealDefaultVisible !== false;
  const pingPreserveHours = publicSettings?.ping_record_preserve_time;
  const isAdmin = canViewExpenseSummary(me);
  const showPrivateIp = isAdmin;

  const viewKey = selectedServer ? `server-${selectedServer.node.uuid}` : 'overview';

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-[#F7F6F3] dark:bg-[#0E0E10] text-[#171717] dark:text-[#F4F4F5]">
      <Topbar
        tagline={tagline}
        selectedServerName={selectedServer?.node.name ?? null}
        onBackToOverview={handleBackToOverview}
        theme={theme}
        onToggleTheme={toggleTheme}
        onRefresh={() => void handleRefresh()}
        refreshing={refreshing}
        me={me}
        isAdmin={isAdmin}
      />

      <div
        ref={scrollContainerRef}
        className="flex-1 overflow-y-auto overflow-x-hidden [scrollbar-gutter:stable]"
      >
        <main className="mx-auto w-full max-w-[1440px] px-4 py-6 lg:px-8">
          {error && (
            <ErrorBanner
              message={error}
              onRetry={() => void reloadAll(false)}
              className="mb-6"
            />
          )}

          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={viewKey}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.14, ease: [0.16, 1, 0.3, 1] }}
            >
              {selectedServer ? (
                <ServerDetailsPage
                  server={selectedServer}
                  theme={theme}
                  showPrivateIp={showPrivateIp}
                  showPrice
                  showTags
                  lastUpdated={lastUpdated}
                  supportedRanges={[...supportedRanges]}
                  pingPreserveHours={pingPreserveHours}
                  showLatencyMonitor={showLatencyMonitor}
                  stealSummary={nodeStealSummaries[selectedServer.node.uuid] ?? null}
                  enableCpuSteal={enableCpuSteal}
                  cpuStealMultiplier={cpuStealMultiplier}
                  cpuStealDefaultVisible={cpuStealDefaultVisible}
                  refreshIntervalSeconds={themeSettings?.refreshIntervalSeconds}
                  onBack={handleBackToOverview}
                />
              ) : (
                <OverviewPage
                  servers={servers}
                  groups={groups}
                  tags={tags}
                  regions={regions}
                  nodeNetHistory={nodeNetHistory}
                  fleetNetHistory={fleetNetHistory}
                  nodePingSummaries={nodePingSummaries}
                  nodeStealSummaries={nodeStealSummaries}
                  fleetStats={fleetStats}
                  expenseSummary={expenseSummary}
                  loading={loading}
                  theme={theme}
                  isAdmin={isAdmin}
                  showPrivateIp={showPrivateIp}
                  lastUpdated={lastUpdated}
                  supportedRanges={[...supportedRanges]}
                  defaultViewMode={defaultViewMode}
                  earthViewMode={earthViewMode}
                  offlineNodesLast={offlineNodesLast}
                  onSelectServer={handleSelectServer}
                />
              )}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      <Toaster
        theme={theme}
        position="bottom-right"
        toastOptions={{
          style: {
            background: theme === 'dark' ? '#151518' : '#FFFFFF',
            border: theme === 'dark' ? '1px solid #27272A' : '1px solid #E8E6E1',
            color: theme === 'dark' ? '#F4F4F5' : '#171717',
          },
        }}
      />
    </div>
  );
}

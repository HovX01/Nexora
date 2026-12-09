import React, { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, ChevronDown, Globe2, X } from 'lucide-react';
import type {
  FleetSummaryStats,
  NodeNetSample,
  RegionSummary,
} from '../../types/komari';
import { cn } from '../../utils/cn';
import { formatPercent, formatSpeed } from '../../utils/telemetry';
import { AnimatedNumber } from '../ui/AnimatedNumber';
import { NetSparkline } from '../ui/ResourceVisuals';

interface FleetRegionalBarProps {
  fleetStats: FleetSummaryStats;
  regions: RegionSummary[];
  fleetNetHistory: NodeNetSample[];
  selectedRegion: string;
  onSelectRegion: (code: string) => void;
}

// Approximate [lat, lon] centers for common VPS hosting countries
const COUNTRY_COORDS: Record<string, [number, number]> = {
  US: [39, -98],
  CA: [54, -105],
  BR: [-15, -48],
  GB: [54, -2],
  IE: [53, -8],
  FR: [46, 2],
  NL: [52.3, 4.9],
  DE: [51, 10],
  CH: [47, 8],
  AT: [47.5, 14.5],
  IT: [42.5, 12.5],
  ES: [40, -4],
  PL: [52, 19],
  SE: [62, 16],
  NO: [61, 9],
  FI: [62, 26],
  LU: [49.8, 6.1],
  TR: [39, 35],
  RU: [56, 42],
  IN: [21, 78],
  SG: [1.3, 103.8],
  MY: [4, 102],
  ID: [-6, 107],
  TH: [14, 101],
  VN: [16, 107],
  HK: [22.3, 114.2],
  TW: [23.7, 121],
  CN: [35, 104],
  KR: [36.5, 127.8],
  JP: [36, 138],
  AU: [-28, 145],
};

// Lightweight continent bounding boxes for dotted orthographic globe aesthetic
const LAND_BOXES: ReadonlyArray<readonly [number, number, number, number]> = [
  // North America
  [25, 68, -135, -60],
  [14, 30, -106, -82],
  // South America
  [-52, 10, -78, -36],
  // Europe
  [36, 68, -10, 40],
  // Africa
  [-34, 35, -16, 48],
  // Asia
  [8, 66, 40, 142],
  // SE Asia & Japan
  [-8, 20, 96, 128],
  [31, 44, 130, 144],
  // Australia
  [-38, -12, 114, 152],
];

function isApproxLand(lat: number, lon: number): boolean {
  for (const [minLat, maxLat, minLon, maxLon] of LAND_BOXES) {
    if (lat >= minLat && lat <= maxLat && lon >= minLon && lon <= maxLon) {
      return true;
    }
  }
  return false;
}

function projectOrtho(
  lat: number,
  lon: number,
  centerLat: number,
  centerLon: number,
  radius: number,
  cx: number,
  cy: number
): { x: number; y: number; visible: boolean } {
  const toRad = Math.PI / 180;
  const phi = lat * toRad;
  const lam = lon * toRad;
  const phi0 = centerLat * toRad;
  const lam0 = centerLon * toRad;

  const cosC =
    Math.sin(phi0) * Math.sin(phi) +
    Math.cos(phi0) * Math.cos(phi) * Math.cos(lam - lam0);

  const x = cx + radius * Math.cos(phi) * Math.sin(lam - lam0);
  const y =
    cy -
    radius *
      (Math.cos(phi0) * Math.sin(phi) -
        Math.sin(phi0) * Math.cos(phi) * Math.cos(lam - lam0));

  return { x, y, visible: cosC > 0.04 };
}

const DottedGlobe: React.FC<{
  regions: RegionSummary[];
  selectedRegion: string;
  onSelectRegion: (code: string) => void;
}> = React.memo(({ regions, selectedRegion, onSelectRegion }) => {
  const size = 168;
  const cx = size / 2;
  const cy = size / 2;
  const radius = 74;

  // Center globe slightly toward selected region or Europe/Eurasia midpoint
  const { centerLat, centerLon } = useMemo(() => {
    if (selectedRegion !== 'all' && COUNTRY_COORDS[selectedRegion]) {
      const [lat, lon] = COUNTRY_COORDS[selectedRegion];
      return { centerLat: Math.max(-20, Math.min(45, lat)), centerLon: lon };
    }
    return { centerLat: 26, centerLon: 28 };
  }, [selectedRegion]);

  const dots = useMemo(() => {
    const result: { x: number; y: number; land: boolean; key: string }[] = [];
    for (let lat = -72; lat <= 76; lat += 7.5) {
      const lonStep = Math.max(7.5, Math.round(8 / Math.max(0.28, Math.cos((lat * Math.PI) / 180))));
      for (let lon = -180; lon < 180; lon += lonStep) {
        const pt = projectOrtho(lat, lon, centerLat, centerLon, radius, cx, cy);
        if (!pt.visible) continue;
        result.push({
          x: pt.x,
          y: pt.y,
          land: isApproxLand(lat, lon),
          key: `${lat}-${lon}`,
        });
      }
    }
    return result;
  }, [centerLat, centerLon]);

  const pins = useMemo(() => {
    return regions
      .map((region) => {
        const coords = COUNTRY_COORDS[region.code];
        if (!coords) return null;
        const pt = projectOrtho(coords[0], coords[1], centerLat, centerLon, radius, cx, cy);
        if (!pt.visible) return null;
        return { region, x: pt.x, y: pt.y };
      })
      .filter((p): p is NonNullable<typeof p> => p !== null);
  }, [regions, centerLat, centerLon]);

  return (
    <div className="relative flex shrink-0 items-center justify-center">
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        aria-label="Global server locations"
        className="select-none"
      >
        <defs>
          <radialGradient id="nx-globe-shade" cx="42%" cy="35%" r="65%">
            <stop offset="0%" stopColor="currentColor" stopOpacity="0.02" />
            <stop offset="85%" stopColor="currentColor" stopOpacity="0.06" />
            <stop offset="100%" stopColor="currentColor" stopOpacity="0.1" />
          </radialGradient>
        </defs>

        <circle
          cx={cx}
          cy={cy}
          r={radius}
          fill="url(#nx-globe-shade)"
          className="text-[#18181B] dark:text-[#F4F4F5] stroke-[#E8E6E1] dark:stroke-[#27272A]"
          strokeWidth="1"
        />

        {dots.map((d) => (
          <circle
            key={d.key}
            cx={d.x.toFixed(1)}
            cy={d.y.toFixed(1)}
            r={d.land ? 1.25 : 0.7}
            className={
              d.land
                ? 'fill-[#71717A]/65 dark:fill-[#A1A1AA]/55'
                : 'fill-[#A1A1AA]/22 dark:fill-[#52525B]/25'
            }
          />
        ))}

        {pins.map(({ region, x, y }) => {
          const isSelected = selectedRegion === region.code;
          const allOffline = region.online === 0;
          return (
            <g
              key={region.code}
              className="cursor-pointer"
              onClick={() => onSelectRegion(isSelected ? 'all' : region.code)}
            >
              <title>{`${region.name}: ${region.online}/${region.total} online`}</title>
              <circle
                cx={x}
                cy={y}
                r={isSelected ? 7 : 5}
                className={
                  allOffline
                    ? 'fill-[#DC2626]/20 dark:fill-[#EF4444]/25'
                    : 'fill-[#16A34A]/20 dark:fill-[#22C55E]/25'
                }
              />
              <circle
                cx={x}
                cy={y}
                r={isSelected ? 3.5 : 2.6}
                className={
                  allOffline
                    ? 'fill-[#DC2626] dark:fill-[#EF4444]'
                    : 'fill-[#16A34A] dark:fill-[#22C55E]'
                }
              />
            </g>
          );
        })}
      </svg>
    </div>
  );
});
DottedGlobe.displayName = 'DottedGlobe';

export const FleetRegionalBar: React.FC<FleetRegionalBarProps> = ({
  fleetStats,
  regions,
  fleetNetHistory,
  selectedRegion,
  onSelectRegion,
}) => {
  const [regionsOpen, setRegionsOpen] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 768 : true
  );
  const allOnline = fleetStats.offlineServers === 0 && fleetStats.totalServers > 0;
  const activeRegionObj =
    selectedRegion !== 'all' ? regions.find((r) => r.code === selectedRegion) ?? null : null;

  return (
    <section aria-label="Fleet status and regions" className="space-y-5">
      {/* Top Fleet Pulse Strip: crisp 2-row layout on mobile, single horizontal strip on md+ */}
      <div className="flex flex-col gap-3 border-b border-[#E8E6E1] dark:border-[#27272A] pb-4 md:flex-row md:items-center md:justify-between md:gap-x-6">
        {/* Mobile Row 1 (Status + Regions toggle) / Desktop Left Cluster */}
        <div className="flex items-center justify-between gap-2 md:contents">
          <div className="flex min-w-0 items-center gap-x-5 gap-y-2 md:flex-wrap">
            {/* Online count */}
            <div className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-full border border-[#E8E6E1] dark:border-[#27272A] bg-[#FFFFFF] dark:bg-[#151518] px-3 py-1 text-xs font-mono tabular-nums">
              <span
                className={cn(
                  'h-2 w-2 rounded-full shrink-0',
                  allOnline
                    ? 'bg-[#16A34A] dark:bg-[#22C55E]'
                    : fleetStats.onlineServers > 0
                      ? 'bg-[#D97706] dark:bg-[#F59E0B]'
                      : 'bg-[#DC2626] dark:bg-[#EF4444]'
                )}
                aria-hidden="true"
              />
              <span className="font-semibold text-[#171717] dark:text-[#F4F4F5]">
                {fleetStats.onlineServers}
              </span>
              <span className="text-[#71717A] dark:text-[#A1A1AA]">
                / {fleetStats.totalServers} online
              </span>
            </div>

            {/* Live total Upload & Download (desktop inline) */}
            <div className="hidden md:flex items-center gap-5 font-mono text-sm tabular-nums whitespace-nowrap">
              <span
                className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                title="Fleet upload throughput"
              >
                <ArrowUp
                  className="h-3.5 w-3.5 shrink-0 text-[#EA580C] dark:text-[#F97316]"
                  aria-hidden="true"
                />
                <AnimatedNumber
                  value={fleetStats.totalNetUpSpeed}
                  format={(v) => formatSpeed(v)}
                  className="font-semibold text-[#171717] dark:text-[#F4F4F5] whitespace-nowrap"
                />
              </span>

              <span
                className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                title="Fleet download throughput"
              >
                <ArrowDown
                  className="h-3.5 w-3.5 shrink-0 text-[#2563EB] dark:text-[#3B82F6]"
                  aria-hidden="true"
                />
                <AnimatedNumber
                  value={fleetStats.totalNetDownSpeed}
                  format={(v) => formatSpeed(v)}
                  className="font-semibold text-[#171717] dark:text-[#F4F4F5] whitespace-nowrap"
                />
              </span>
            </div>

            {/* Quiet inline fleet resource summary */}
            <div className="hidden xl:flex items-center gap-2 whitespace-nowrap text-xs font-mono tabular-nums text-[#71717A] dark:text-[#A1A1AA]">
              <span>CPU {formatPercent(fleetStats.avgCpuPercent, 1)}</span>
              <span aria-hidden="true" className="opacity-45">·</span>
              <span>RAM {formatPercent(fleetStats.memPercent, 1)}</span>
              <span aria-hidden="true" className="opacity-45">·</span>
              <span>Disk {formatPercent(fleetStats.diskPercent, 0)}</span>
              <span aria-hidden="true" className="opacity-45">·</span>
              <span>{fleetStats.totalCores} vCPU</span>
            </div>
          </div>

          {/* Right cluster: active region pill + desktop sparkline + Regions toggle */}
          <div className="flex shrink-0 items-center gap-2.5 sm:gap-3">
            {activeRegionObj && (
              <button
                type="button"
                onClick={() => onSelectRegion('all')}
                className="inline-flex max-w-[120px] items-center gap-1 rounded-full border border-[#18181B]/20 dark:border-[#F4F4F5]/20 bg-[#FFFFFF] dark:bg-[#151518] px-2.5 py-1 text-xs font-medium text-[#171717] dark:text-[#F4F4F5] hover:bg-[#F1EFEA] dark:hover:bg-[#1D1D22] transition-colors cursor-pointer"
              >
                <span className="truncate">{activeRegionObj.name}</span>
                <X className="h-3 w-3 shrink-0 text-[#71717A]" aria-hidden="true" />
              </button>
            )}

            <NetSparkline
              samples={fleetNetHistory}
              width={96}
              height={24}
              showLiveDot={fleetStats.onlineServers > 0}
              className="hidden md:block"
            />

            {regions.length > 0 && (
              <button
                type="button"
                onClick={() => setRegionsOpen((v) => !v)}
                aria-expanded={regionsOpen}
                className="inline-flex shrink-0 items-center gap-1.5 sm:gap-2 rounded-full border border-[#E8E6E1] dark:border-[#27272A] bg-[#FFFFFF] dark:bg-[#151518] px-2.5 sm:px-3 py-1.5 text-xs font-medium text-[#171717] dark:text-[#F4F4F5] hover:border-[#D4D2CC] dark:hover:border-[#3F3F46] transition-colors cursor-pointer whitespace-nowrap"
              >
                <Globe2 className="h-3.5 w-3.5 text-[#71717A] dark:text-[#A1A1AA]" aria-hidden="true" />
                <span>
                  {regions.length} {regions.length === 1 ? 'region' : 'regions'}
                </span>
                <ChevronDown
                  className={cn(
                    'h-3.5 w-3.5 text-[#71717A] dark:text-[#A1A1AA] transition-transform duration-200',
                    regionsOpen && 'rotate-180'
                  )}
                  aria-hidden="true"
                />
              </button>
            )}
          </div>
        </div>

        {/* Mobile Row 2: Dedicated Bandwidth + Live Waveform strip (never breaks mid-number) */}
        <div className="flex items-center justify-between gap-3 md:hidden">
          <div className="flex min-w-0 flex-wrap items-center gap-x-3.5 gap-y-1 font-mono text-[13px] tabular-nums">
            <span
              className="inline-flex items-center gap-1 whitespace-nowrap shrink-0"
              title="Fleet upload throughput"
            >
              <ArrowUp
                className="h-3.5 w-3.5 shrink-0 text-[#EA580C] dark:text-[#F97316]"
                aria-hidden="true"
              />
              <AnimatedNumber
                value={fleetStats.totalNetUpSpeed}
                format={(v) => formatSpeed(v)}
                className="font-semibold text-[#171717] dark:text-[#F4F4F5] whitespace-nowrap"
              />
            </span>

            <span
              className="inline-flex items-center gap-1 whitespace-nowrap shrink-0"
              title="Fleet download throughput"
            >
              <ArrowDown
                className="h-3.5 w-3.5 shrink-0 text-[#2563EB] dark:text-[#3B82F6]"
                aria-hidden="true"
              />
              <AnimatedNumber
                value={fleetStats.totalNetDownSpeed}
                format={(v) => formatSpeed(v)}
                className="font-semibold text-[#171717] dark:text-[#F4F4F5] whitespace-nowrap"
              />
            </span>
          </div>

          <div className="w-20 shrink-0 sm:w-28">
            <NetSparkline
              samples={fleetNetHistory}
              width={96}
              height={24}
              responsive
              showLiveDot={fleetStats.onlineServers > 0}
            />
          </div>
        </div>
      </div>

      {/* Collapsible Regional Distribution with Dotted Globe */}
      {regionsOpen && regions.length > 0 && (
        <div
          data-testid="region-overview-panel"
          className="flex flex-col items-center gap-6 border-b border-[#E8E6E1] dark:border-[#27272A] pb-6 md:flex-row md:items-center md:gap-10"
        >
          <div className="hidden sm:block">
            <DottedGlobe
              regions={regions}
              selectedRegion={selectedRegion}
              onSelectRegion={onSelectRegion}
            />
          </div>

          <div className="grid w-full flex-1 grid-cols-1 gap-x-8 gap-y-2 sm:grid-cols-2 lg:grid-cols-3">
            {regions.map((region) => {
              const isSelected = selectedRegion === region.code;
              return (
                <button
                  key={region.code}
                  type="button"
                  onClick={() => onSelectRegion(isSelected ? 'all' : region.code)}
                  aria-pressed={isSelected}
                  className={cn(
                    'group flex flex-col gap-1 rounded-lg px-2.5 py-2 text-left transition-colors cursor-pointer',
                    isSelected
                      ? 'bg-[#FFFFFF] dark:bg-[#151518] ring-1 ring-[#18181B]/20 dark:ring-[#F4F4F5]/20'
                      : 'hover:bg-[#EFECE6]/70 dark:hover:bg-[#18181B]/80'
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="inline-flex h-5 min-w-6 items-center justify-center rounded bg-[#ECEAE4] dark:bg-[#232328] px-1 font-mono text-[10px] font-semibold tracking-wide text-[#52525B] dark:text-[#D4D4D8] shrink-0">
                        {region.code}
                      </span>
                      <span className="truncate text-[13px] font-medium text-[#171717] dark:text-[#F4F4F5]">
                        {region.name}
                      </span>
                    </div>
                    <span className="font-mono text-xs tabular-nums text-[#71717A] dark:text-[#A1A1AA] shrink-0">
                      {region.online}/{region.total}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-3.5 gap-y-0.5 pl-8 font-mono text-[11px] tabular-nums text-[#71717A] dark:text-[#A1A1AA]">
                    <span className="inline-flex items-center gap-1 whitespace-nowrap">
                      <span className="text-[#EA580C] dark:text-[#F97316]" aria-hidden="true">↑</span>
                      <span>{formatSpeed(region.netUp)}</span>
                    </span>
                    <span className="inline-flex items-center gap-1 whitespace-nowrap">
                      <span className="text-[#2563EB] dark:text-[#3B82F6]" aria-hidden="true">↓</span>
                      <span>{formatSpeed(region.netDown)}</span>
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
};

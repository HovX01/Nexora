import React, { useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, ChevronDown, Globe2, X } from 'lucide-react';
import type {
  EarthViewMode,
  FleetSummaryStats,
  NodeNetSample,
  RegionSummary,
} from '../../types/komari';
import { cn } from '../../utils/cn';
import { formatPercent, formatSpeed } from '../../utils/telemetry';
import { AnimatedNumber } from '../ui/AnimatedNumber';
import { CountryFlag } from '../ui/CountryFlag';
import { NetSparkline } from '../ui/ResourceVisuals';

interface FleetRegionalBarProps {
  fleetStats: FleetSummaryStats;
  regions: RegionSummary[];
  fleetNetHistory: NodeNetSample[];
  selectedRegion: string;
  earthViewMode?: EarthViewMode;
  onSelectRegion: (code: string) => void;
}

// Approximate [lat, lon] centers for common VPS hosting countries
const COUNTRY_COORDS: Record<string, [number, number]> = {
  US: [39, -98],
  CA: [54, -105],
  BR: [-15, -48],
  GB: [54, -2],
  UK: [54, -2],
  IE: [53, -8],
  FR: [46, 2],
  NL: [52.3, 4.9],
  DE: [51, 10],
  CH: [47, 8],
  AT: [47.5, 14.5],
  IT: [42.5, 12.5],
  ES: [40, -4],
  PT: [39.5, -8],
  BE: [50.8, 4.4],
  DK: [56, 10],
  PL: [52, 19],
  CZ: [49.8, 15.5],
  RO: [45.9, 25],
  BG: [42.7, 25.5],
  UA: [49, 31],
  SE: [62, 16],
  NO: [61, 9],
  FI: [62, 26],
  LU: [49.8, 6.1],
  TR: [39, 35],
  RU: [56, 42],
  AE: [24, 54],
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

// Simplified continent polygons [lat, lon] for recognizable dotted landmasses
const CONTINENT_POLYGONS: ReadonlyArray<ReadonlyArray<readonly [number, number]>> = [
  // North America
  [
    [70, -162], [70, -125], [60, -95], [52, -55], [42, -70], [26, -80],
    [22, -97], [14, -84], [18, -104], [32, -117], [48, -125], [60, -145],
  ],
  // Greenland
  [[60, -44], [70, -22], [82, -32], [78, -68], [66, -54]],
  // South America
  [
    [11, -74], [8, -60], [-5, -35], [-23, -43], [-54, -68], [-52, -75],
    [-18, -71], [-4, -81],
  ],
  // Europe
  [
    [36, -9], [44, -9], [50, -5], [58, 5], [70, 20], [70, 42], [52, 42],
    [45, 38], [41, 29], [38, 22], [44, 14], [40, 18], [43, 5], [36, -5],
  ],
  // UK & Ireland
  [[50, -6], [58, -6], [58, 2], [51, 1]],
  // Africa
  [
    [35, -6], [37, 10], [31, 32], [12, 44], [10, 51], [-10, 40],
    [-34, 25], [-34, 18], [-16, 12], [5, 9], [5, -8], [15, -17], [28, -13],
  ],
  // Eurasia / Asia
  [
    [42, 28], [55, 40], [72, 68], [72, 138], [64, 170], [52, 140], [40, 128],
    [30, 122], [20, 109], [8, 105], [16, 97], [22, 88], [8, 77], [24, 67],
    [26, 56], [13, 45], [29, 35], [37, 36],
  ],
  // Japan
  [[31, 130], [36, 141], [44, 145], [43, 140], [35, 133]],
  // Indonesia / SE Asia islands
  [[-8, 105], [-6, 118], [2, 118], [5, 96], [-4, 102]],
  // Australia
  [[-12, 130], [-14, 143], [-28, 153], [-38, 147], [-35, 115], [-21, 114]],
];

function pointInPolygon(lat: number, lon: number, poly: ReadonlyArray<readonly [number, number]>): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [yi, xi] = poly[i];
    const [yj, xj] = poly[j];
    const intersect =
      yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function isLand(lat: number, lon: number): boolean {
  for (const poly of CONTINENT_POLYGONS) {
    if (pointInPolygon(lat, lon, poly)) return true;
  }
  return false;
}

interface SpherePoint {
  latRad: number;
  lonRad: number;
  land: boolean;
}

// Evenly distributed Fibonacci sphere points (computed once, zero per-frame allocation)
const SPHERE_POINTS: SpherePoint[] = (() => {
  const count = 880;
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));
  const pts: SpherePoint[] = [];
  for (let i = 0; i < count; i++) {
    const y = 1 - (i / (count - 1)) * 2; // 1 to -1
    const latRad = Math.asin(Math.max(-1, Math.min(1, y)));
    const theta = goldenAngle * i;
    const lonRad = ((theta + Math.PI) % (Math.PI * 2)) - Math.PI;
    const latDeg = (latRad * 180) / Math.PI;
    const lonDeg = (lonRad * 180) / Math.PI;
    pts.push({
      latRad,
      lonRad,
      land: isLand(latDeg, lonDeg),
    });
  }
  return pts;
})();

function normalizeLonDeg(lon: number): number {
  let v = ((lon + 180) % 360 + 360) % 360 - 180;
  if (v === -180) v = 180;
  return v;
}

function shortestLonDelta(from: number, to: number): number {
  let d = normalizeLonDeg(to) - normalizeLonDeg(from);
  if (d > 180) d -= 360;
  if (d < -180) d += 360;
  return d;
}

function projectPoint(
  latRad: number,
  lonRad: number,
  centerLatRad: number,
  centerLonRad: number,
  radius: number,
  cx: number,
  cy: number
): { x: number; y: number; z: number } {
  const dLon = lonRad - centerLonRad;
  const sinPhi = Math.sin(latRad);
  const cosPhi = Math.cos(latRad);
  const sinPhi0 = Math.sin(centerLatRad);
  const cosPhi0 = Math.cos(centerLatRad);
  const cosDLon = Math.cos(dLon);

  const z = sinPhi0 * sinPhi + cosPhi0 * cosPhi * cosDLon;
  const x = cx + radius * cosPhi * Math.sin(dLon);
  const y = cy - radius * (cosPhi0 * sinPhi - sinPhi0 * cosPhi * cosDLon);
  return { x, y, z };
}

const DottedGlobe: React.FC<{
  regions: RegionSummary[];
  selectedRegion: string;
  animate?: boolean;
  onSelectRegion: (code: string) => void;
}> = React.memo(({ regions, selectedRegion, animate = true, onSelectRegion }) => {
  const size = 168;
  const cx = size / 2;
  const cy = size / 2;
  const radius = 74;

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [hoveredRegion, setHoveredRegion] = useState<{
    region: RegionSummary;
    x: number;
    y: number;
  } | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  // Mutable animation state kept in refs for smooth 60fps without React re-renders
  const stateRef = useRef({
    lat: 24,
    lon: 22,
    velLat: 0,
    velLon: 0,
    targetLat: null as number | null,
    targetLon: null as number | null,
    dragging: false,
    hovering: false,
    lastPointerX: 0,
    lastPointerY: 0,
    dragDistance: 0,
    resumeAutoAt: 0,
    projectedPins: [] as { region: RegionSummary; x: number; y: number; z: number }[],
  });

  const regionsRef = useRef(regions);
  const selectedRegionRef = useRef(selectedRegion);
  const animateRef = useRef(animate);
  regionsRef.current = regions;
  selectedRegionRef.current = selectedRegion;
  animateRef.current = animate;

  // Smoothly focus globe when user picks a country in the regional list
  useEffect(() => {
    const s = stateRef.current;
    if (selectedRegion !== 'all' && COUNTRY_COORDS[selectedRegion]) {
      const [lat, lon] = COUNTRY_COORDS[selectedRegion];
      s.targetLat = Math.max(-45, Math.min(48, lat));
      s.targetLon = lon;
      s.velLat = 0;
      s.velLon = 0;
    } else {
      s.targetLat = null;
      s.targetLon = null;
    }
  }, [selectedRegion]);

  // 60fps HiDPI Canvas render & physics loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    let rafId = 0;
    let lastTime = performance.now();

    const draw = (now: number) => {
      const dt = Math.min(48, Math.max(8, now - lastTime));
      lastTime = now;
      const dtScale = dt / 16.67;

      const s = stateRef.current;

      // Update rotation physics
      if (!s.dragging) {
        if (s.targetLat !== null && s.targetLon !== null) {
          const dLon = shortestLonDelta(s.lon, s.targetLon);
          const dLat = s.targetLat - s.lat;
          s.lon = normalizeLonDeg(s.lon + dLon * Math.min(1, 0.1 * dtScale));
          s.lat += dLat * Math.min(1, 0.1 * dtScale);
        } else {
          // Apply momentum inertia
          if (Math.abs(s.velLon) > 0.005 || Math.abs(s.velLat) > 0.005) {
            s.lon = normalizeLonDeg(s.lon + s.velLon * dtScale);
            s.lat = Math.max(-55, Math.min(55, s.lat + s.velLat * dtScale));
            const decay = Math.pow(0.93, dtScale);
            s.velLon *= decay;
            s.velLat *= decay;
          } else if (
            animateRef.current &&
            !s.hovering &&
            !prefersReducedMotion &&
            now >= s.resumeAutoAt
          ) {
            // Calm, gentle auto-rotation
            s.lon = normalizeLonDeg(s.lon + 0.14 * dtScale);
            // Softly ease latitude back toward pleasant 22° northern tilt
            s.lat += (22 - s.lat) * Math.min(1, 0.006 * dtScale);
          }
        }
      }

      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const pixelSize = Math.round(size * dpr);
      if (canvas.width !== pixelSize || canvas.height !== pixelSize) {
        canvas.width = pixelSize;
        canvas.height = pixelSize;
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, size, size);

      const isDark = document.documentElement.classList.contains('dark');

      // Subtle 3D sphere shading
      const grad = ctx.createRadialGradient(
        cx - radius * 0.28,
        cy - radius * 0.3,
        radius * 0.08,
        cx,
        cy,
        radius
      );
      if (isDark) {
        grad.addColorStop(0, 'rgba(244, 244, 245, 0.04)');
        grad.addColorStop(0.8, 'rgba(244, 244, 245, 0.02)');
        grad.addColorStop(1, 'rgba(0, 0, 0, 0.28)');
      } else {
        grad.addColorStop(0, 'rgba(255, 255, 255, 0.72)');
        grad.addColorStop(0.75, 'rgba(24, 24, 27, 0.04)');
        grad.addColorStop(1, 'rgba(24, 24, 27, 0.11)');
      }

      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.lineWidth = 1;
      ctx.strokeStyle = isDark ? 'rgba(63, 63, 70, 0.65)' : 'rgba(214, 211, 204, 0.9)';
      ctx.stroke();

      const centerLatRad = (s.lat * Math.PI) / 180;
      const centerLonRad = (s.lon * Math.PI) / 180;

      // Draw Fibonacci dots with depth-based fade
      for (let i = 0; i < SPHERE_POINTS.length; i++) {
        const pt = SPHERE_POINTS[i];
        const p = projectPoint(pt.latRad, pt.lonRad, centerLatRad, centerLonRad, radius - 1.5, cx, cy);
        if (p.z <= 0.03) continue;

        const depth = Math.pow(p.z, 0.65);
        const dotR = pt.land ? 0.95 + depth * 0.55 : 0.45 + depth * 0.3;

        if (pt.land) {
          ctx.fillStyle = isDark
            ? `rgba(180, 180, 188, ${(0.22 + depth * 0.52).toFixed(3)})`
            : `rgba(82, 82, 91, ${(0.22 + depth * 0.52).toFixed(3)})`;
        } else {
          ctx.fillStyle = isDark
            ? `rgba(82, 82, 91, ${(0.1 + depth * 0.22).toFixed(3)})`
            : `rgba(161, 161, 170, ${(0.1 + depth * 0.22).toFixed(3)})`;
        }

        ctx.beginPath();
        ctx.arc(p.x, p.y, dotR, 0, Math.PI * 2);
        ctx.fill();
      }

      // Project & render active server region markers
      const pulse = prefersReducedMotion ? 0.5 : (Math.sin(now / 520) + 1) * 0.5;
      const nextPins: { region: RegionSummary; x: number; y: number; z: number }[] = [];

      for (const region of regionsRef.current) {
        const coords = COUNTRY_COORDS[region.code];
        if (!coords) continue;
        const p = projectPoint(
          (coords[0] * Math.PI) / 180,
          (coords[1] * Math.PI) / 180,
          centerLatRad,
          centerLonRad,
          radius - 1.5,
          cx,
          cy
        );
        if (p.z <= 0.06) continue;
        nextPins.push({ region, x: p.x, y: p.y, z: p.z });
      }

      // Draw back-to-front so nearer markers sit cleanly on top
      nextPins.sort((a, b) => a.z - b.z);
      s.projectedPins = nextPins;

      for (const pin of nextPins) {
        const isSelected = selectedRegionRef.current === pin.region.code;
        const allOffline = pin.region.online === 0;
        const haloR = (isSelected ? 7.2 : 4.8) + pulse * 1.6;
        const coreR = isSelected ? 3.4 : 2.5;

        ctx.beginPath();
        ctx.arc(pin.x, pin.y, haloR, 0, Math.PI * 2);
        ctx.fillStyle = allOffline
          ? isDark
            ? 'rgba(239, 68, 68, 0.26)'
            : 'rgba(220, 38, 38, 0.22)'
          : isDark
            ? 'rgba(34, 197, 94, 0.28)'
            : 'rgba(22, 163, 74, 0.22)';
        ctx.fill();

        ctx.beginPath();
        ctx.arc(pin.x, pin.y, coreR, 0, Math.PI * 2);
        ctx.fillStyle = allOffline
          ? isDark
            ? '#EF4444'
            : '#DC2626'
          : isDark
            ? '#22C55E'
            : '#16A34A';
        ctx.fill();

        if (isSelected) {
          ctx.lineWidth = 1.25;
          ctx.strokeStyle = isDark ? '#F4F4F5' : '#FFFFFF';
          ctx.stroke();
        }
      }

      ctx.restore();
      rafId = window.requestAnimationFrame(draw);
    };

    rafId = window.requestAnimationFrame(draw);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  const findNearestPin = (localX: number, localY: number) => {
    let best: { region: RegionSummary; x: number; y: number; dist: number } | null = null;
    for (const pin of stateRef.current.projectedPins) {
      const dx = localX - pin.x;
      const dy = localY - pin.y;
      const dist = Math.hypot(dx, dy);
      if (dist <= 11 && (!best || dist < best.dist)) {
        best = { region: pin.region, x: pin.x, y: pin.y, dist };
      }
    }
    return best;
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const s = stateRef.current;
    s.dragging = true;
    s.targetLat = null;
    s.targetLon = null;
    s.velLat = 0;
    s.velLon = 0;
    s.lastPointerX = e.clientX;
    s.lastPointerY = e.clientY;
    s.dragDistance = 0;
    setIsDragging(true);
    setHoveredRegion(null);
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const s = stateRef.current;
    if (s.dragging) {
      const dx = e.clientX - s.lastPointerX;
      const dy = e.clientY - s.lastPointerY;
      s.lastPointerX = e.clientX;
      s.lastPointerY = e.clientY;
      s.dragDistance += Math.hypot(dx, dy);

      const dLon = -dx * 0.58;
      const dLat = dy * 0.48;
      s.lon = normalizeLonDeg(s.lon + dLon);
      s.lat = Math.max(-55, Math.min(55, s.lat + dLat));
      s.velLon = dLon * 0.65;
      s.velLat = dLat * 0.55;
      return;
    }

    const rect = e.currentTarget.getBoundingClientRect();
    const hit = findNearestPin(e.clientX - rect.left, e.clientY - rect.top);
    if (hit) {
      setHoveredRegion({ region: hit.region, x: hit.x, y: hit.y });
    } else if (hoveredRegion) {
      setHoveredRegion(null);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const s = stateRef.current;
    if (!s.dragging) return;
    s.dragging = false;
    s.resumeAutoAt = performance.now() + 2400;
    setIsDragging(false);

    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }

    // Treat short tap/click without drag as a marker click
    if (s.dragDistance < 6) {
      const rect = e.currentTarget.getBoundingClientRect();
      const hit = findNearestPin(e.clientX - rect.left, e.clientY - rect.top);
      if (hit) {
        const isSelected = selectedRegionRef.current === hit.region.code;
        onSelectRegion(isSelected ? 'all' : hit.region.code);
      }
    }
  };

  return (
    <div
      className="relative flex shrink-0 items-center justify-center"
      style={{ width: size, height: size }}
    >
      <canvas
        ref={canvasRef}
        width={size}
        height={size}
        role="img"
        aria-label="Interactive global server locations globe. Drag to rotate or click a marker to filter by region."
        title="Drag to rotate · Click a marker to filter"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onPointerEnter={() => {
          stateRef.current.hovering = true;
        }}
        onPointerLeave={() => {
          stateRef.current.hovering = false;
          setHoveredRegion(null);
        }}
        className={cn(
          'block h-full w-full select-none touch-none rounded-full',
          isDragging
            ? 'cursor-grabbing'
            : hoveredRegion
              ? 'cursor-pointer'
              : 'cursor-grab'
        )}
      />

      {hoveredRegion && !isDragging && (
        <div
          className="pointer-events-none absolute z-10 flex items-center gap-1.5 whitespace-nowrap rounded-md border border-[#E8E6E1] dark:border-[#27272A] bg-[#FFFFFF]/95 dark:bg-[#151518]/95 px-2 py-1 text-[11px] font-medium text-[#171717] dark:text-[#F4F4F5] shadow-sm backdrop-blur-sm -translate-x-1/2 -translate-y-[calc(100%+8px)]"
          style={{ left: hoveredRegion.x, top: hoveredRegion.y }}
        >
          <CountryFlag
            code={hoveredRegion.region.code}
            title={hoveredRegion.region.name}
            size="sm"
          />
          <span>{hoveredRegion.region.name}</span>
          <span className="font-mono text-[10px] text-[#71717A] dark:text-[#A1A1AA]">
            {hoveredRegion.region.online}/{hoveredRegion.region.total}
          </span>
        </div>
      )}
    </div>
  );
});
DottedGlobe.displayName = 'DottedGlobe';

export const FleetRegionalBar: React.FC<FleetRegionalBarProps> = ({
  fleetStats,
  regions,
  fleetNetHistory,
  selectedRegion,
  earthViewMode = 'earth',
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
              <span>
                CPU <AnimatedNumber value={fleetStats.avgCpuPercent} format={(v) => formatPercent(v, 1)} />
              </span>
              <span aria-hidden="true" className="opacity-45">·</span>
              <span>
                RAM <AnimatedNumber value={fleetStats.memPercent} format={(v) => formatPercent(v, 1)} />
              </span>
              <span aria-hidden="true" className="opacity-45">·</span>
              <span>
                Disk <AnimatedNumber value={fleetStats.diskPercent} format={(v) => formatPercent(v, 0)} />
              </span>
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
                className="inline-flex max-w-[140px] items-center gap-1.5 rounded-full border border-[#18181B]/20 dark:border-[#F4F4F5]/20 bg-[#FFFFFF] dark:bg-[#151518] px-2.5 py-1 text-xs font-medium text-[#171717] dark:text-[#F4F4F5] hover:bg-[#F1EFEA] dark:hover:bg-[#1D1D22] transition-colors cursor-pointer"
              >
                <CountryFlag code={activeRegionObj.code} title={activeRegionObj.name} size="sm" />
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
          {earthViewMode !== 'hide' && (
            <div className="hidden sm:block">
              <DottedGlobe
                regions={regions}
                selectedRegion={selectedRegion}
                animate={earthViewMode !== 'earth-stop'}
                onSelectRegion={onSelectRegion}
              />
            </div>
          )}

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
                      <CountryFlag code={region.code} title={region.name} size="md" />
                      <span className="truncate text-[13px] font-medium text-[#171717] dark:text-[#F4F4F5]">
                        {region.name}
                      </span>
                    </div>
                    <span className="font-mono text-xs tabular-nums text-[#71717A] dark:text-[#A1A1AA] shrink-0">
                      {region.online}/{region.total}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-3.5 gap-y-0.5 pl-[29px] font-mono text-[11px] tabular-nums text-[#71717A] dark:text-[#A1A1AA]">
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

import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'motion/react';
import type { NodeNetSample } from '../types/komari';
import { interpolateNetSamples, interpolateNullableSeries } from '../utils/telemetry';

function easeOutCubic(t: number): number {
  return 1 - (1 - t) * (1 - t) * (1 - t);
}

function nullableSeriesEqual(a: Array<number | null>, b: Array<number | null>): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

function netSamplesEqual(a: NodeNetSample[], b: NodeNetSample[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (a[i].up !== b[i].up || a[i].down !== b[i].down) return false;
  }
  return true;
}

/**
 * Smoothly interpolates an array of nullable numeric values (e.g. RTT ms waveform)
 * over `durationMs` via requestAnimationFrame. Redirects seamlessly from the current
 * in-flight frame when new telemetry arrives before the prior transition completes.
 */
export function useSmoothedNullableSeries(
  values: Array<number | null>,
  durationMs = 480
): Array<number | null> {
  const prefersReducedMotion = useReducedMotion();
  const [rendered, setRendered] = useState<Array<number | null>>(() => values);
  const currentRef = useRef<Array<number | null>>(values);
  const targetRef = useRef<Array<number | null>>(values);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    if (nullableSeriesEqual(targetRef.current, values)) {
      return;
    }
    targetRef.current = values;

    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }

    const from = currentRef.current;
    if (
      prefersReducedMotion ||
      from.length === 0 ||
      values.length === 0 ||
      from.length !== values.length
    ) {
      currentRef.current = values;
      setRendered(values);
      return;
    }

    const startTime = performance.now();
    const step = (now: number) => {
      const raw = Math.min(1, (now - startTime) / durationMs);
      const eased = easeOutCubic(raw);
      const frame = interpolateNullableSeries(from, values, eased);
      currentRef.current = frame;
      setRendered(frame);

      if (raw < 1) {
        rafRef.current = window.requestAnimationFrame(step);
      } else {
        rafRef.current = null;
        currentRef.current = values;
      }
    };

    rafRef.current = window.requestAnimationFrame(step);

    return () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [values, durationMs, prefersReducedMotion]);

  return rendered;
}

function resampleNetSamples(from: NodeNetSample[], targetLength: number): NodeNetSample[] {
  if (from.length === targetLength) return from;
  if (from.length === 0 || targetLength <= 0) return [];
  if (from.length === 1) {
    return Array.from({ length: targetLength }, () => ({ up: from[0].up, down: from[0].down }));
  }
  const denom = Math.max(1, targetLength - 1);
  return Array.from({ length: targetLength }, (_, i) => {
    const pos = (i / denom) * (from.length - 1);
    const leftIdx = Math.floor(pos);
    const rightIdx = Math.min(from.length - 1, leftIdx + 1);
    const frac = pos - leftIdx;
    const a = from[leftIdx];
    const b = from[rightIdx];
    return {
      up: a.up + (b.up - a.up) * frac,
      down: a.down + (b.down - a.down) * frac,
    };
  });
}

/**
 * Smoothly interpolates rolling dual-channel { up, down } network sparkline samples
 * so curves, gradient fills, and live endpoint beacons glide together in lockstep.
 */
export function useSmoothedNetSamples(
  samples: NodeNetSample[],
  durationMs = 480
): NodeNetSample[] {
  const prefersReducedMotion = useReducedMotion();
  const [rendered, setRendered] = useState<NodeNetSample[]>(() => samples);
  const currentRef = useRef<NodeNetSample[]>(samples);
  const targetRef = useRef<NodeNetSample[]>(samples);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    if (netSamplesEqual(targetRef.current, samples)) {
      return;
    }
    targetRef.current = samples;

    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }

    const rawFrom = currentRef.current;
    if (prefersReducedMotion || rawFrom.length === 0 || samples.length === 0) {
      currentRef.current = samples;
      setRendered(samples);
      return;
    }

    const from =
      rawFrom.length === samples.length
        ? rawFrom
        : resampleNetSamples(rawFrom, samples.length);

    const startTime = performance.now();
    const step = (now: number) => {
      const raw = Math.min(1, (now - startTime) / durationMs);
      const eased = easeOutCubic(raw);
      const frame = interpolateNetSamples(from, samples, eased);
      currentRef.current = frame;
      setRendered(frame);

      if (raw < 1) {
        rafRef.current = window.requestAnimationFrame(step);
      } else {
        rafRef.current = null;
        currentRef.current = samples;
      }
    };

    rafRef.current = window.requestAnimationFrame(step);

    return () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [samples, durationMs, prefersReducedMotion]);

  return rendered;
}

import React, { useEffect, useRef, useState } from 'react';
import { animate, useMotionValue, useReducedMotion } from 'motion/react';
import { cn } from '../../utils/cn';

interface AnimatedNumberProps {
  value: number;
  format: (value: number) => string;
  duration?: number;
  className?: string;
}

/**
 * Smoothly interpolates live numeric telemetry values (CPU %, Memory %, Disk %,
 * Network speed, Load average) on every polling tick with tabular-nums stability.
 */
export const AnimatedNumber: React.FC<AnimatedNumberProps> = ({
  value,
  format,
  duration = 0.55,
  className,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const safeValue = Number.isFinite(value) ? value : 0;
  const motionVal = useMotionValue(safeValue);
  const [display, setDisplay] = useState<string>(() => format(safeValue));
  const formatRef = useRef(format);
  formatRef.current = format;
  const lastTargetRef = useRef<number>(safeValue);

  useEffect(() => {
    if (prefersReducedMotion) {
      lastTargetRef.current = safeValue;
      motionVal.set(safeValue);
      setDisplay(formatRef.current(safeValue));
      return;
    }

    if (lastTargetRef.current === safeValue) {
      return;
    }
    lastTargetRef.current = safeValue;

    const controls = animate(motionVal, safeValue, {
      duration,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (latest) => {
        setDisplay(formatRef.current(latest));
      },
    });

    return () => controls.stop();
  }, [safeValue, duration, motionVal, prefersReducedMotion]);

  return <span className={cn('tabular-nums', className)}>{display}</span>;
};

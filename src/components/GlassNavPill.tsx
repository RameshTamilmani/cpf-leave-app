import React, { useLayoutEffect, useState } from 'react';

interface GlassNavPillProps {
  activeIndex: number;
  totalCount: number;
  containerRef: React.RefObject<HTMLElement | null>;
  itemRefs: React.RefObject<Array<HTMLButtonElement | null>>;
  variant: 'bottom' | 'header';
}

interface PillMetrics {
  left: number;
  width: number;
  measured: boolean;
}

export const GlassNavPill: React.FC<GlassNavPillProps> = ({
  activeIndex,
  totalCount,
  containerRef,
  itemRefs,
  variant,
}) => {
  const [metrics, setMetrics] = useState<PillMetrics>({
    left: 0,
    width: 0,
    measured: false,
  });

  useLayoutEffect(() => {
    const updateMetrics = () => {
      const container = containerRef.current;
      const target = itemRefs.current[activeIndex];
      if (!container || !target) return;

      const cRect = container.getBoundingClientRect();
      const tRect = target.getBoundingClientRect();
      if (tRect.width <= 0) return;

      const nextLeft = tRect.left - cRect.left;
      const nextWidth = tRect.width;

      setMetrics((prev) =>
        prev.measured &&
        Math.abs(prev.left - nextLeft) < 0.5 &&
        Math.abs(prev.width - nextWidth) < 0.5
          ? prev
          : { left: nextLeft, width: nextWidth, measured: true }
      );
    };

    updateMetrics();

    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(updateMetrics);
    if (containerRef.current) observer.observe(containerRef.current);
    itemRefs.current.forEach((btn) => {
      if (btn) observer.observe(btn);
    });
    return () => observer.disconnect();
  }, [activeIndex, totalCount, containerRef, itemRefs]);

  const insetX = variant === 'bottom' ? 6 : 0;
  const pillLeft = metrics.measured ? metrics.left + insetX : 0;
  const pillWidth = metrics.measured ? Math.max(0, metrics.width - insetX * 2) : 0;
  const fallbackLeftPct = (activeIndex / Math.max(1, totalCount)) * 100;
  const fallbackWidthPct = 100 / Math.max(1, totalCount);

  const pillSurfaceClass =
    variant === 'bottom'
      ? 'bg-primary/14 dark:bg-primary/24 backdrop-blur-md rounded-2xl border border-white/55 dark:border-white/15 shadow-[inset_0_1px_0_rgba(255,255,255,0.55),0_4px_12px_rgba(0,80,72,0.10)]'
      : 'bg-primary backdrop-blur-md rounded-full border border-white/25 shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_4px_12px_rgba(0,80,72,0.18)]';

  const outerVerticalClass = variant === 'bottom' ? 'top-1.5 bottom-1.5' : 'top-1 bottom-1';

  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      <div
        className={`glass-nav-pill absolute ${outerVerticalClass} left-0 ${pillSurfaceClass}`}
        style={
          metrics.measured
            ? {
                width: `${pillWidth}px`,
                transform: `translate3d(${pillLeft}px, 0, 0)`,
              }
            : {
                width: `calc(${fallbackWidthPct}% - ${insetX * 2}px)`,
                left: `calc(${fallbackLeftPct}% + ${insetX}px)`,
                opacity: variant === 'header' ? 0 : 1,
              }
        }
      />
    </div>
  );
};

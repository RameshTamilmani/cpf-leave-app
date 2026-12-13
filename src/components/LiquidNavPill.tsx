import React, { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';

interface LiquidNavPillProps {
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

export const LiquidNavPill: React.FC<LiquidNavPillProps> = ({
  activeIndex,
  totalCount,
  containerRef,
  itemRefs,
  variant,
}) => {
  const rawId = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const filterId = `liquid-nav-goo-${variant}-${rawId}`;

  const [metrics, setMetrics] = useState<PillMetrics>({
    left: 0,
    width: 0,
    measured: false,
  });
  const [stretchState, setStretchState] = useState<{
    seq: number;
    active: boolean;
    span: number;
  }>({
    seq: 0,
    active: false,
    span: 1,
  });
  const prevIndexRef = useRef<number>(activeIndex);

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

  useEffect(() => {
    const prev = prevIndexRef.current;
    if (prev === activeIndex) return;
    const span = Math.max(1, Math.abs(activeIndex - prev));
    prevIndexRef.current = activeIndex;
    setStretchState((s) => ({ seq: s.seq + 1, active: true, span }));
    const timer = window.setTimeout(() => {
      setStretchState((s) => ({ ...s, active: false }));
    }, 380);
    return () => window.clearTimeout(timer);
  }, [activeIndex]);

  const insetX = variant === 'bottom' ? 6 : 0;
  const pillLeft = metrics.measured ? metrics.left + insetX : 0;
  const pillWidth = metrics.measured ? Math.max(0, metrics.width - insetX * 2) : 0;
  const fallbackLeftPct = (activeIndex / Math.max(1, totalCount)) * 100;
  const fallbackWidthPct = 100 / Math.max(1, totalCount);

  const pillSurfaceClass =
    variant === 'bottom'
      ? 'bg-primary/14 dark:bg-primary/24 rounded-2xl'
      : 'bg-primary rounded-full shadow-2xs';

  const outerVerticalClass = variant === 'bottom' ? 'top-1.5 bottom-1.5' : 'top-1 bottom-1';
  const dropletWidth = Math.max(18, pillWidth * 0.66);
  const dropletOffset = Math.max(0, (pillWidth - dropletWidth) / 2);
  const stretchScale = stretchState.span >= 2 ? 1.24 : 1.15;

  return (
    <>
      <svg
        aria-hidden="true"
        className="pointer-events-none fixed h-0 w-0 overflow-hidden"
      >
        <defs>
          <filter
            id={filterId}
            x="-25%"
            y="-40%"
            width="150%"
            height="180%"
            colorInterpolationFilters="sRGB"
          >
            <feGaussianBlur
              in="SourceGraphic"
              stdDeviation={variant === 'bottom' ? 4.5 : 3.5}
              result="blur"
            />
            <feColorMatrix
              in="blur"
              mode="matrix"
              values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 18 -7"
              result="goo"
            />
            <feComposite in="SourceGraphic" in2="goo" operator="atop" />
          </filter>
        </defs>
      </svg>

      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
        style={{ filter: `url(#${filterId})` }}
      >
        {/* Main sliding elastic liquid pill */}
        <div
          className={`liquid-nav-pill absolute ${outerVerticalClass} left-0`}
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
        >
          <div
            key={stretchState.seq}
            className={`liquid-nav-pill-body h-full w-full ${pillSurfaceClass} ${
              stretchState.active ? 'is-stretching' : ''
            }`}
            style={
              stretchState.active
                ? ({ '--pill-stretch-x': stretchScale } as React.CSSProperties)
                : undefined
            }
          />
        </div>

        {/* Trailing goo droplet that merges via SVG filter while traveling */}
        {metrics.measured && (
          <div
            className={`liquid-nav-droplet absolute ${outerVerticalClass} left-0`}
            style={{
              width: `${dropletWidth}px`,
              transform: `translate3d(${pillLeft + dropletOffset}px, 0, 0) scaleX(${
                stretchState.active ? 1.2 : 0.9
              }) scaleY(${stretchState.active ? 0.76 : 0.88})`,
            }}
          >
            <div className={`h-full w-full ${pillSurfaceClass}`} />
          </div>
        )}
      </div>
    </>
  );
};

import React, { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';

export interface LiquidTabTransitionProps<T extends string = string> {
  /** Current active tab key */
  activeKey: T;
  /** Previous tab key for directional sweep computation */
  fromKey?: T;
  /** Monotonic sequence incremented ONLY when switching tabs via tab button clicks */
  triggerSeq: number;
  /** Ordered tab keys used to determine forward/backward sweep direction */
  order?: readonly T[];
  /** Wave reveal duration in milliseconds (default: 380ms) */
  durationMs?: number;
  /** Scroll to top on tab switch (default: true) */
  scrollToTop?: boolean;
  /** Optional wrapper class name */
  className?: string;
  children: React.ReactNode;
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

interface WaveFramePaths {
  clipPathD: string;
  backWaveD: string;
  frontWaveD: string;
  crestStrokeD: string;
  overlayOpacity: number;
}

/**
 * Computes C1-smooth cubic Bézier multi-wave curves for both the normalized
 * objectBoundingBox SVG clipPath (0..1) and the matching overlay SVG (0..1000).
 */
function buildLiquidWavePaths(
  progress: number,
  direction: 'forward' | 'backward'
): WaveFramePaths {
  const p = Math.min(1, Math.max(0, progress));
  // Smooth ease-in-out blended with gentle linear flow for balanced 380ms sweep
  const smooth = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
  const eased = 0.28 * p + 0.72 * smooth;

  // Sweep wave crest from just outside the incoming edge cleanly past the opposite edge
  const xBase = 1.06 - eased * 1.29;
  // Bulging multi-wave amplitude peaks mid-sweep (~13.5% each side = ~35% peak-to-trough depth)
  const amp = 0.042 + 0.095 * Math.sin(Math.PI * eased);
  const phi = 0.35 + p * 4.5;

  const k1 = 2 * Math.PI * 2.5;
  const k2 = 2 * Math.PI * 4.2;

  const evalWave = (y: number) =>
    xBase + amp * (Math.sin(k1 * y + phi) + 0.32 * Math.sin(k2 * y - 1.3 * phi));

  const evalSlope = (y: number) =>
    amp * (k1 * Math.cos(k1 * y + phi) + 0.32 * k2 * Math.cos(k2 * y - 1.3 * phi));

  const xAt = (y: number) => (direction === 'forward' ? evalWave(y) : 1 - evalWave(y));
  const mAt = (y: number) => (direction === 'forward' ? evalSlope(y) : -evalSlope(y));

  // Secondary undulating back-wave with offset phase & wider bulge
  const backOffset = 0.042 * Math.sin(Math.PI * eased);
  const backPhi = phi + 1.55;
  const kBack = 2 * Math.PI * 2.15;
  const xBackAt = (y: number) => {
    const raw =
      (xBase - backOffset) +
      amp * 1.12 * (Math.sin(kBack * y + backPhi) + 0.28 * Math.sin(k2 * y + 0.9 * backPhi));
    return direction === 'forward' ? raw : 1 - raw;
  };
  const mBackAt = (y: number) => {
    const rawM =
      amp * 1.12 * (kBack * Math.cos(kBack * y + backPhi) + 0.28 * k2 * Math.cos(k2 * y + 0.9 * backPhi));
    return direction === 'forward' ? rawM : -rawM;
  };

  const segs = 10;
  const dy = 1 / segs;

  // 1. Normalized objectBoundingBox clipPath (0..1)
  let clipNorm = `M ${xAt(0).toFixed(4)} 0`;
  // 2. Scaled SVG crest curve (0..1000)
  let crestScaled = `M ${(xAt(0) * 1000).toFixed(1)} 0`;
  // 3. Scaled secondary wave curve (0..1000)
  let backScaled = `M ${(xBackAt(0) * 1000).toFixed(1)} 0`;

  for (let i = 0; i < segs; i++) {
    const y0 = i * dy;
    const y1 = (i + 1) * dy;

    const x0 = xAt(y0);
    const x1 = xAt(y1);
    const m0 = mAt(y0);
    const m1 = mAt(y1);
    const cx1 = x0 + (m0 * dy) / 3;
    const cy1 = y0 + dy / 3;
    const cx2 = x1 - (m1 * dy) / 3;
    const cy2 = y1 - dy / 3;

    clipNorm += ` C ${cx1.toFixed(4)} ${cy1.toFixed(4)}, ${cx2.toFixed(4)} ${cy2.toFixed(4)}, ${x1.toFixed(4)} ${y1.toFixed(4)}`;
    crestScaled += ` C ${(cx1 * 1000).toFixed(1)} ${(cy1 * 1000).toFixed(1)}, ${(cx2 * 1000).toFixed(1)} ${(cy2 * 1000).toFixed(1)}, ${(x1 * 1000).toFixed(1)} ${(y1 * 1000).toFixed(1)}`;

    const bx0 = xBackAt(y0);
    const bx1 = xBackAt(y1);
    const bm0 = mBackAt(y0);
    const bm1 = mBackAt(y1);
    const bcx1 = bx0 + (bm0 * dy) / 3;
    const bcx2 = bx1 - (bm1 * dy) / 3;

    backScaled += ` C ${(bcx1 * 1000).toFixed(1)} ${(cy1 * 1000).toFixed(1)}, ${(bcx2 * 1000).toFixed(1)} ${(cy2 * 1000).toFixed(1)}, ${(bx1 * 1000).toFixed(1)} ${(y1 * 1000).toFixed(1)}`;
  }

  const clipCloseX = direction === 'forward' ? '1.30' : '-0.30';
  const clipPathD = `${clipNorm} L ${clipCloseX} 1 L ${clipCloseX} 0 Z`;

  // Close visible liquid gradient ribbons trailing behind the advancing crest
  const frontTrailX =
    direction === 'forward'
      ? ((xBase + 0.34) * 1000).toFixed(1)
      : ((1 - (xBase + 0.34)) * 1000).toFixed(1);
  const backTrailX =
    direction === 'forward'
      ? ((xBase + 0.42) * 1000).toFixed(1)
      : ((1 - (xBase + 0.42)) * 1000).toFixed(1);

  const frontWaveD = `${crestScaled} L ${frontTrailX} 1000 L ${frontTrailX} 0 Z`;
  const backWaveD = `${backScaled} L ${backTrailX} 1000 L ${backTrailX} 0 Z`;

  // Smooth fade in at start and fade out as wave exits
  const overlayOpacity =
    p < 0.12
      ? 0.35 + (p / 0.12) * 0.65
      : p > 0.78
      ? Math.max(0, 1 - (p - 0.78) / 0.22)
      : 1;

  return {
    clipPathD,
    backWaveD,
    frontWaveD,
    crestStrokeD: crestScaled,
    overlayOpacity,
  };
}

export function LiquidTabTransition<T extends string = string>({
  activeKey,
  fromKey,
  triggerSeq,
  order,
  durationMs = 380,
  scrollToTop = true,
  className = '',
  children,
}: LiquidTabTransitionProps<T>) {
  const rawId = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const clipId = `liquid-tab-clip-${rawId}`;
  const backGradId = `liquid-wave-back-${rawId}`;
  const frontGradId = `liquid-wave-front-${rawId}`;
  const foamGradId = `liquid-wave-foam-${rawId}`;

  const [activeAnim, setActiveAnim] = useState<{
    seq: number;
    direction: 'forward' | 'backward';
    reduced: boolean;
  } | null>(null);

  const prevSeqRef = useRef<number>(triggerSeq);
  const prevKeyRef = useRef<T>(activeKey);
  const rafRef = useRef<number | null>(null);
  const fallbackTimerRef = useRef<number | null>(null);

  const clipPathRef = useRef<SVGPathElement | null>(null);
  const overlayRef = useRef<HTMLDivElement | null>(null);
  const backWaveRef = useRef<SVGPathElement | null>(null);
  const frontWaveRef = useRef<SVGPathElement | null>(null);
  const foamGlowRef = useRef<SVGPathElement | null>(null);
  const foamEdgeRef = useRef<SVGPathElement | null>(null);

  const stopAnimation = () => {
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (fallbackTimerRef.current !== null) {
      window.clearTimeout(fallbackTimerRef.current);
      fallbackTimerRef.current = null;
    }
  };

  useLayoutEffect(() => {
    const keyChanged = prevKeyRef.current !== activeKey;
    const buttonClicked = triggerSeq > 0 && triggerSeq !== prevSeqRef.current;
    prevKeyRef.current = activeKey;
    prevSeqRef.current = triggerSeq;

    if (!keyChanged && !buttonClicked) return;

    if (scrollToTop && typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }

    stopAnimation();

    if (!buttonClicked) {
      // Programmatic tab change (not via tab button click): switch cleanly without wave reveal
      setActiveAnim(null);
      return;
    }

    const prevIdx = order && fromKey ? order.indexOf(fromKey) : -1;
    const nextIdx = order ? order.indexOf(activeKey) : -1;
    const direction: 'forward' | 'backward' =
      prevIdx !== -1 && nextIdx !== -1 && nextIdx < prevIdx ? 'backward' : 'forward';

    const reduced = prefersReducedMotion();
    setActiveAnim({ seq: triggerSeq, direction, reduced });
  }, [activeKey, fromKey, triggerSeq, order, scrollToTop]);

  useLayoutEffect(() => {
    if (!activeAnim) return;

    if (activeAnim.reduced) {
      fallbackTimerRef.current = window.setTimeout(() => {
        setActiveAnim(null);
      }, 130);
      return stopAnimation;
    }

    const applyFrame = (progress: number) => {
      const frame = buildLiquidWavePaths(progress, activeAnim.direction);
      clipPathRef.current?.setAttribute('d', frame.clipPathD);
      backWaveRef.current?.setAttribute('d', frame.backWaveD);
      frontWaveRef.current?.setAttribute('d', frame.frontWaveD);
      foamGlowRef.current?.setAttribute('d', frame.crestStrokeD);
      foamEdgeRef.current?.setAttribute('d', frame.crestStrokeD);
      if (overlayRef.current) {
        overlayRef.current.style.opacity = frame.overlayOpacity.toFixed(3);
      }
    };

    // Paint initial entering wave crest synchronously before first frame
    applyFrame(0.05);

    const startTime = performance.now();
    const tick = (now: number) => {
      const elapsed = Math.max(0, now - startTime);
      const progress = Math.min(1, elapsed / durationMs);
      applyFrame(progress);

      if (progress < 1) {
        rafRef.current = window.requestAnimationFrame(tick);
      } else {
        rafRef.current = null;
        if (fallbackTimerRef.current !== null) {
          window.clearTimeout(fallbackTimerRef.current);
          fallbackTimerRef.current = null;
        }
        setActiveAnim(null);
      }
    };

    rafRef.current = window.requestAnimationFrame(tick);
    fallbackTimerRef.current = window.setTimeout(() => {
      stopAnimation();
      setActiveAnim(null);
    }, durationMs + 140);

    return stopAnimation;
  }, [activeAnim, durationMs]);

  useEffect(() => stopAnimation, []);

  const isWaveActive = Boolean(activeAnim && !activeAnim.reduced);
  const isReducedActive = Boolean(activeAnim && activeAnim.reduced);
  const direction = activeAnim?.direction ?? 'forward';
  const gradX1 = direction === 'forward' ? '0%' : '100%';
  const gradX2 = direction === 'forward' ? '100%' : '0%';

  return (
    <div className={`relative w-full overflow-x-clip ${className}`}>
      {/* Dynamic SVG clipPath updated per animation frame via requestAnimationFrame */}
      <svg aria-hidden="true" className="pointer-events-none fixed h-0 w-0 overflow-hidden">
        <defs>
          <clipPath id={clipId} clipPathUnits="objectBoundingBox">
            <path ref={clipPathRef} d="M 0 0 L 1 0 L 1 1 L 0 1 Z" />
          </clipPath>
        </defs>
      </svg>

      {/* Incoming screen clipped behind the flowing curved liquid wave */}
      <div
        className={`w-full ${isReducedActive ? 'liquid-fade-enter' : ''}`}
        style={
          isWaveActive
            ? {
                clipPath: `url(#${clipId})`,
                WebkitClipPath: `url(#${clipId})`,
                willChange: 'clip-path',
              }
            : undefined
        }
      >
        {children}
      </div>

      {/* Synchronized SVG translucent multi-wave liquid body + luminous foam crest */}
      {isWaveActive && (
        <div
          ref={overlayRef}
          aria-hidden="true"
          className="pointer-events-none fixed inset-x-0 top-16 bottom-16 md:bottom-0 z-20 overflow-hidden"
          style={{ willChange: 'opacity' }}
        >
          <svg
            viewBox="0 0 1000 1000"
            preserveAspectRatio="none"
            className="h-full w-full overflow-visible"
          >
            <defs>
              <linearGradient id={backGradId} x1={gradX1} y1="0%" x2={gradX2} y2="0%">
                <stop offset="0%" stopColor="var(--color-primary)" stopOpacity="0.22" />
                <stop offset="45%" stopColor="var(--color-primary-container)" stopOpacity="0.11" />
                <stop offset="100%" stopColor="var(--color-primary)" stopOpacity="0" />
              </linearGradient>
              <linearGradient id={frontGradId} x1={gradX1} y1="0%" x2={gradX2} y2="0%">
                <stop offset="0%" stopColor="var(--color-primary-fixed)" stopOpacity="0.38" />
                <stop offset="28%" stopColor="var(--color-primary)" stopOpacity="0.24" />
                <stop offset="72%" stopColor="var(--color-primary-container)" stopOpacity="0.08" />
                <stop offset="100%" stopColor="var(--color-primary)" stopOpacity="0" />
              </linearGradient>
              <linearGradient id={foamGradId} x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#ffffff" stopOpacity="0.35" />
                <stop offset="30%" stopColor="var(--color-primary-fixed)" stopOpacity="0.9" />
                <stop offset="55%" stopColor="#ffffff" stopOpacity="0.95" />
                <stop offset="82%" stopColor="var(--color-primary-fixed)" stopOpacity="0.82" />
                <stop offset="100%" stopColor="#ffffff" stopOpacity="0.35" />
              </linearGradient>
            </defs>

            <path ref={backWaveRef} fill={`url(#${backGradId})`} />
            <path ref={frontWaveRef} fill={`url(#${frontGradId})`} />
            <path
              ref={foamGlowRef}
              fill="none"
              stroke="var(--color-primary-fixed-dim)"
              strokeOpacity="0.28"
              strokeWidth="22"
              strokeLinecap="round"
            />
            <path
              ref={foamEdgeRef}
              fill="none"
              stroke={`url(#${foamGradId})`}
              strokeWidth="6"
              strokeLinecap="round"
            />
          </svg>
        </div>
      )}
    </div>
  );
}

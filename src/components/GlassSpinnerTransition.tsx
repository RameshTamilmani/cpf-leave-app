import React, { useCallback, useEffect, useRef, useState } from 'react';

export interface GlassTabItem<T extends string = string> {
  id: T;
  label: string;
  icon: string;
}

export interface GlassSpinnerTransitionProps<T extends string = string> {
  /** Current active tab key */
  activeKey: T;
  /** Ordered tab metadata used for direction and slide-to-next-tab spinner target */
  tabs: readonly GlassTabItem<T>[];
  /** Callback triggered when sliding or spinning moves to another tab */
  onSelectTab: (tab: T) => void;
  /** Spin-in transition duration in milliseconds (default: 360ms) */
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

function hasOpenModal(): boolean {
  if (typeof document === 'undefined') return false;
  return document.querySelector('[role="dialog"], [aria-modal="true"]') !== null;
}

function isInteractiveOrHorizontalScroll(target: EventTarget | null, container: HTMLElement | null, pointerType: string): boolean {
  if (!(target instanceof HTMLElement)) return false;
  // Never steal input/selection from text inputs, selects, sliders, or explicit opt-outs
  if (
    target.closest(
      'input, textarea, select, option, [contenteditable="true"], [role="slider"], [data-no-swipe]'
    )
  ) {
    return true;
  }
  // On desktop mouse, avoid triggering page-slide drag from inside clickable buttons/links
  if (pointerType === 'mouse' && target.closest('button, a, label')) {
    return true;
  }
  // Respect nested horizontally scrollable containers
  let node: HTMLElement | null = target;
  while (node && node !== container) {
    const style = window.getComputedStyle(node);
    const overflowX = style.overflowX;
    if (
      (overflowX === 'auto' || overflowX === 'scroll') &&
      node.scrollWidth > node.clientWidth + 4
    ) {
      return true;
    }
    node = node.parentElement;
  }
  return false;
}

const SLIDE_LOCK_DISTANCE = 16;
const SWITCH_DISTANCE_THRESHOLD = 56;
const SWITCH_VELOCITY_DISTANCE = 24;
const SWITCH_VELOCITY_THRESHOLD = 0.35;

export function GlassSpinnerTransition<T extends string = string>({
  activeKey,
  tabs,
  onSelectTab,
  durationMs = 360,
  scrollToTop = true,
  className = '',
  children,
}: GlassSpinnerTransitionProps<T>) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const prevKeyRef = useRef<T>(activeKey);
  const spinTimerRef = useRef<number | null>(null);
  const suppressClickTimerRef = useRef<number | null>(null);
  const suppressClickRef = useRef(false);

  const [slideDx, setSlideDx] = useState(0);
  const [spinAnim, setSpinAnim] = useState<{
    seq: number;
    active: boolean;
    direction: 'forward' | 'backward';
    targetTab: GlassTabItem<T> | undefined;
    reduced: boolean;
  }>({
    seq: 0,
    active: false,
    direction: 'forward',
    targetTab: undefined,
    reduced: false,
  });

  const gestureRef = useRef<{
    pointerId: number | null;
    pointerType: string;
    startX: number;
    startY: number;
    lastX: number;
    lastTime: number;
    vx: number;
    mode: 'idle' | 'pending' | 'locked' | 'ignored';
  }>({
    pointerId: null,
    pointerType: '',
    startX: 0,
    startY: 0,
    lastX: 0,
    lastTime: 0,
    vx: 0,
    mode: 'idle',
  });

  const clearSpinTimer = useCallback(() => {
    if (spinTimerRef.current !== null) {
      window.clearTimeout(spinTimerRef.current);
      spinTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (prevKeyRef.current === activeKey) return;

    const prevIdx = tabs.findIndex((t) => t.id === prevKeyRef.current);
    const nextIdx = tabs.findIndex((t) => t.id === activeKey);
    const direction: 'forward' | 'backward' =
      prevIdx !== -1 && nextIdx !== -1 && nextIdx < prevIdx ? 'backward' : 'forward';
    const targetTab = nextIdx !== -1 ? tabs[nextIdx] : undefined;

    prevKeyRef.current = activeKey;

    if (scrollToTop && typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }

    clearSpinTimer();
    const reduced = prefersReducedMotion();
    setSpinAnim((prev) => ({
      seq: prev.seq + 1,
      active: true,
      direction,
      targetTab,
      reduced,
    }));

    spinTimerRef.current = window.setTimeout(
      () => {
        setSpinAnim((prev) => ({ ...prev, active: false }));
      },
      reduced ? 120 : durationMs
    );
  }, [activeKey, tabs, durationMs, scrollToTop, clearSpinTimer]);

  useEffect(() => {
    return () => {
      clearSpinTimer();
      if (suppressClickTimerRef.current !== null) {
        window.clearTimeout(suppressClickTimerRef.current);
      }
    };
  }, [clearSpinTimer]);

  const scheduleClickClear = useCallback(() => {
    if (suppressClickTimerRef.current !== null) {
      window.clearTimeout(suppressClickTimerRef.current);
    }
    suppressClickTimerRef.current = window.setTimeout(() => {
      suppressClickRef.current = false;
      suppressClickTimerRef.current = null;
    }, 80);
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (hasOpenModal()) return;
    if (isInteractiveOrHorizontalScroll(e.target, containerRef.current, e.pointerType)) return;

    suppressClickRef.current = false;
    const now = performance.now();
    gestureRef.current = {
      pointerId: e.pointerId,
      pointerType: e.pointerType,
      startX: e.clientX,
      startY: e.clientY,
      lastX: e.clientX,
      lastTime: now,
      vx: 0,
      mode: 'pending',
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const g = gestureRef.current;
    if (g.pointerId !== e.pointerId || g.mode === 'idle' || g.mode === 'ignored') return;

    const dx = e.clientX - g.startX;
    const dy = e.clientY - g.startY;

    if (g.mode === 'pending') {
      if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx) * 0.9) {
        g.mode = 'ignored';
        return;
      }
      if (Math.abs(dx) > SLIDE_LOCK_DISTANCE && Math.abs(dx) > Math.abs(dy) * 1.4) {
        g.mode = 'locked';
        suppressClickRef.current = true;
        try {
          e.currentTarget.setPointerCapture?.(e.pointerId);
        } catch {
          // Ignore environments where synthetic pointer events lack capture
        }
        setSlideDx(dx);
      }
      return;
    }

    const now = performance.now();
    const dt = Math.max(8, now - g.lastTime);
    g.vx = (e.clientX - g.lastX) / dt;
    g.lastX = e.clientX;
    g.lastTime = now;
    setSlideDx(dx);
  };

  const finishGesture = (e: React.PointerEvent<HTMLDivElement>, cancelled = false) => {
    const g = gestureRef.current;
    if (g.pointerId !== e.pointerId) return;

    const wasLocked = g.mode === 'locked';
    const dx = e.clientX - g.startX;
    const vx = g.vx;

    gestureRef.current.pointerId = null;
    gestureRef.current.mode = 'idle';

    if (!wasLocked) return;

    try {
      if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore release errors
    }

    scheduleClickClear();
    setSlideDx(0);

    if (cancelled) return;

    const currentIdx = tabs.findIndex((t) => t.id === activeKey);
    if (currentIdx === -1) return;

    const isNext = dx < 0;
    const targetIdx = isNext ? currentIdx + 1 : currentIdx - 1;
    const targetTab = tabs[targetIdx];
    if (!targetTab) return;

    const passedDistance = Math.abs(dx) >= SWITCH_DISTANCE_THRESHOLD;
    const passedFlick =
      Math.abs(dx) >= SWITCH_VELOCITY_DISTANCE &&
      Math.abs(vx) >= SWITCH_VELOCITY_THRESHOLD &&
      Math.sign(vx) === Math.sign(dx);

    if (passedDistance || passedFlick) {
      onSelectTab(targetTab.id);
    }
  };

  const handleClickCapture = (e: React.MouseEvent<HTMLDivElement>) => {
    if (suppressClickRef.current) {
      e.preventDefault();
      e.stopPropagation();
      suppressClickRef.current = false;
    }
  };

  const currentIdx = tabs.findIndex((t) => t.id === activeKey);
  const isSliding = slideDx !== 0;
  const reducedMotion = prefersReducedMotion();

  const slideTargetTab =
    slideDx < 0
      ? tabs[currentIdx + 1]
      : slideDx > 0
      ? tabs[currentIdx - 1]
      : undefined;

  const dampedDx = isSliding
    ? slideTargetTab
      ? Math.max(-180, Math.min(180, slideDx))
      : slideDx * 0.22
    : 0;
  const slideRatio = dampedDx / 140;
  const slideReady = Boolean(slideTargetTab && Math.abs(slideDx) >= SWITCH_DISTANCE_THRESHOLD);
  const slideSpinDeg = dampedDx * 2.2;
  const slideRotateYDeg = -(slideRatio * 18);
  const slideScale = 1 - Math.min(0.055, Math.abs(slideRatio) * 0.042);

  const animParity = spinAnim.seq % 2 === 0 ? 'a' : 'b';
  const stageAnimClass =
    !isSliding && spinAnim.active
      ? spinAnim.reduced
        ? 'glass-fade-enter'
        : spinAnim.direction === 'forward'
        ? `glass-spin-enter-forward-${animParity}`
        : `glass-spin-enter-backward-${animParity}`
      : '';

  const showGlassSpinnerOverlay =
    (!reducedMotion && isSliding) || (!isSliding && spinAnim.active && !spinAnim.reduced);

  return (
    <div
      ref={containerRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={(e) => finishGesture(e, false)}
      onPointerCancel={(e) => finishGesture(e, true)}
      onClickCapture={handleClickCapture}
      className={`relative w-full overflow-x-clip touch-pan-y ${className}`}
    >
      {/* 3D Frosted Glass Stage */}
      <div
        className={`w-full ${stageAnimClass}`}
        style={
          isSliding && !reducedMotion
            ? {
                transform: `perspective(1200px) translate3d(${(dampedDx * 0.28).toFixed(1)}px, 0, ${(-Math.abs(slideRatio) * 36).toFixed(1)}px) rotateY(${slideRotateYDeg.toFixed(2)}deg) scale(${slideScale.toFixed(4)})`,
                transformOrigin: slideDx < 0 ? '60% 50%' : '40% 50%',
                transition: 'none',
                willChange: 'transform',
              }
            : !isSliding && !spinAnim.active
            ? {
                transition: 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)',
              }
            : undefined
        }
      >
        {children}
      </div>

      {/* Specular Frosted Glass Glint across surface while spinning/sliding */}
      {isSliding && !reducedMotion && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-x-0 top-16 bottom-16 md:bottom-0 z-20 overflow-hidden"
          style={{
            opacity: Math.min(0.85, Math.abs(slideRatio) * 0.9),
            backdropFilter: `blur(${Math.min(4, Math.abs(slideRatio) * 3.5).toFixed(1)}px)`,
            WebkitBackdropFilter: `blur(${Math.min(4, Math.abs(slideRatio) * 3.5).toFixed(1)}px)`,
            background: `linear-gradient(${slideDx < 0 ? '112deg' : '248deg'}, transparent 18%, rgba(255,255,255,0.18) 46%, rgba(159,242,228,0.14) 54%, transparent 82%)`,
          }}
        />
      )}

      {!isSliding && spinAnim.active && !spinAnim.reduced && (
        <div
          key={`sheen-${spinAnim.seq}`}
          aria-hidden="true"
          className={`pointer-events-none fixed inset-x-0 top-16 bottom-16 md:bottom-0 z-20 overflow-hidden ${
            spinAnim.direction === 'forward'
              ? 'glass-sheen-sweep-forward'
              : 'glass-sheen-sweep-backward'
          }`}
        />
      )}

      {/* Non-blocking Frosted Glass Spinner Dial (tracks slide rotation or spins on tab switch) */}
      {showGlassSpinnerOverlay && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-x-0 top-1/2 -translate-y-1/2 z-30 flex flex-col items-center justify-center gap-2"
        >
          <div
            key={!isSliding ? `dial-${spinAnim.seq}` : 'dial-slide'}
            className={`relative flex items-center justify-center rounded-full backdrop-blur-xl transition-transform duration-150 ${
              isSliding
                ? slideReady
                  ? 'w-20 h-20 scale-[1.06] bg-surface-container-lowest/75 dark:bg-surface-container-high/80 border border-primary/50 shadow-[0_14px_38px_rgba(0,80,72,0.22),inset_0_1px_1px_rgba(255,255,255,0.85)]'
                  : 'w-[74px] h-[74px] scale-100 bg-surface-container-lowest/62 dark:bg-surface-container-high/68 border border-white/65 dark:border-white/20 shadow-[0_10px_28px_rgba(0,0,0,0.14),inset_0_1px_1px_rgba(255,255,255,0.75)]'
                : 'glass-spinner-badge w-16 h-16 bg-surface-container-lowest/65 dark:bg-surface-container-high/72 border border-white/70 dark:border-white/20 shadow-[0_12px_32px_rgba(0,80,72,0.18),inset_0_1px_1px_rgba(255,255,255,0.8)]'
            }`}
          >
            {/* Outer rotating frosted glass spinner ring */}
            <svg
              viewBox="0 0 64 64"
              className={`absolute inset-1 w-[calc(100%-8px)] h-[calc(100%-8px)] ${
                !isSliding ? 'glass-spinner-ring-spin' : ''
              }`}
              style={
                isSliding
                  ? { transform: `rotate(${slideSpinDeg.toFixed(1)}deg)` }
                  : undefined
              }
            >
              <circle
                cx="32"
                cy="32"
                r="26"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                className="text-on-surface/10"
              />
              <circle
                cx="32"
                cy="32"
                r="26"
                fill="none"
                stroke="var(--color-primary)"
                strokeWidth="3.2"
                strokeLinecap="round"
                strokeDasharray="58 108"
                opacity={slideReady || !isSliding ? 0.95 : 0.72}
              />
              <circle
                cx="32"
                cy="32"
                r="26"
                fill="none"
                stroke="#ffffff"
                strokeWidth="2"
                strokeLinecap="round"
                strokeDasharray="18 148"
                strokeDashoffset="-12"
                opacity="0.75"
              />
            </svg>

            {/* Inner Tab Icon */}
            <span
              className={`material-symbols-outlined transition-colors duration-150 ${
                slideReady || !isSliding ? 'text-primary text-[24px]' : 'text-on-surface text-[22px]'
              }`}
              style={{ fontVariationSettings: "'FILL' 1" }}
            >
              {isSliding
                ? slideTargetTab
                  ? slideTargetTab.icon
                  : slideDx > 0
                  ? 'first_page'
                  : 'last_page'
                : spinAnim.targetTab?.icon || 'autorenew'}
            </span>
          </div>

          {isSliding && slideTargetTab && (
            <div
              className={`px-3 py-1 rounded-full backdrop-blur-xl text-xs font-semibold tracking-tight transition-all duration-150 flex items-center gap-1 ${
                slideReady
                  ? 'bg-primary text-on-primary shadow-md scale-105'
                  : 'bg-surface-container-lowest/75 dark:bg-surface-container-high/80 text-on-surface border border-white/60 dark:border-white/15 shadow-sm'
              }`}
            >
              {slideDx > 0 && <span aria-hidden="true">←</span>}
              <span>{slideTargetTab.label}</span>
              {slideDx < 0 && <span aria-hidden="true">→</span>}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

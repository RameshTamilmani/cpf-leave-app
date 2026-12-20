import React, { useEffect } from 'react';
import { useModalScrollLock } from '../hooks/useModalScrollLock';
import { formatCycleDays, type CycleWorkingDaysStats } from '../utils/cycleStats';
import { isValidISODate } from '../data/singaporeHolidays2026';

interface CycleWorkingDaysModalProps {
  isOpen: boolean;
  onClose: () => void;
  stats: CycleWorkingDaysStats;
  alAvailable: number;
  slAvailable: number;
  coAvailable: number;
}

function formatShortDisplayDate(iso: string): string {
  if (!isValidISODate(iso)) return iso;
  return new Date(iso + 'T00:00:00').toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function formatDayMonth(iso: string): string {
  if (!isValidISODate(iso)) return iso;
  return new Date(iso + 'T00:00:00').toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
  });
}

export const CycleWorkingDaysModal: React.FC<CycleWorkingDaysModalProps> = ({
  isOpen,
  onClose,
  stats,
  alAvailable,
  slAvailable,
  coAvailable,
}) => {
  useModalScrollLock(isOpen);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const startLabel = formatShortDisplayDate(stats.cycleStart);
  const endLabel = formatShortDisplayDate(stats.cycleEnd);
  const startTick = formatDayMonth(stats.cycleStart);
  const endTick = formatDayMonth(stats.cycleEnd);
  const hasPlannedLeave = stats.plannedLeaveDaysRemaining > 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-xs sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="cycle-working-days-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-surface-card rounded-t-3xl sm:rounded-3xl shadow-2xl flex flex-col max-h-[90dvh] min-h-0 overflow-hidden border border-surface-container"
      >
        {/* Sheet grab handle (mobile) */}
        <div className="sm:hidden flex justify-center pt-2.5 pb-0.5 shrink-0" aria-hidden="true">
          <div className="w-10 h-1 rounded-full bg-outline-variant/60" />
        </div>

        {/* Header with subtle gradient wash */}
        <header className="relative overflow-hidden flex items-start gap-3 px-4 sm:px-5 pt-3.5 sm:pt-5 pb-3.5 shrink-0 bg-gradient-to-br from-teal-50/90 via-cyan-50/55 to-indigo-50/65 dark:from-teal-950/70 dark:via-cyan-950/45 dark:to-indigo-950/55 border-b border-teal-200/50 dark:border-teal-400/15">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-teal-600 via-cyan-600 to-indigo-600 dark:from-teal-400 dark:via-cyan-400 dark:to-indigo-400 text-white dark:text-slate-950 flex items-center justify-center shrink-0 shadow-sm">
            <span aria-hidden="true" className="material-symbols-outlined text-[22px]">
              date_range
            </span>
          </div>
          <div className="flex-1 min-w-0">
            <h2
              id="cycle-working-days-title"
              className="text-base font-bold leading-6 text-slate-900 dark:text-teal-50"
            >
              Cycle Working Days
            </h2>
            <p className="text-xs leading-5 text-teal-900/75 dark:text-cyan-100/75 tabular-nums">
              {startLabel} – {endLabel} · {stats.elapsedPercent}% elapsed
            </p>
          </div>
          <button
            type="button"
            aria-label="Close cycle working days breakdown"
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-white/75 dark:bg-white/10 hover:bg-white dark:hover:bg-white/18 flex items-center justify-center text-slate-700 dark:text-teal-50 shrink-0 cursor-pointer transition-colors border border-teal-200/60 dark:border-white/15"
          >
            <span aria-hidden="true" className="material-symbols-outlined text-[20px]">
              close
            </span>
          </button>
        </header>

        {/* Scrollable Content */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 sm:px-5 pt-4 pb-4 space-y-4">
          {/* Progress timeline */}
          <div className="space-y-1.5">
            <div
              className="h-2.5 w-full rounded-full bg-slate-900/8 dark:bg-white/10 overflow-hidden shadow-inner"
              role="progressbar"
              aria-valuenow={stats.elapsedPercent}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Leave cycle elapsed progress"
            >
              <div
                className="h-full rounded-full bg-gradient-to-r from-teal-600 via-cyan-500 to-indigo-500 dark:from-teal-400 dark:via-cyan-300 dark:to-indigo-400 shadow-[0_0_12px_rgba(34,211,238,0.45)] transition-all duration-300"
                style={{ width: `${stats.elapsedPercent}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-[11px] text-on-surface-variant tabular-nums">
              <span>{startTick}</span>
              <span className="font-semibold bg-gradient-to-r from-teal-700 to-indigo-700 dark:from-teal-300 dark:to-indigo-300 bg-clip-text text-transparent">
                {stats.isCycleCompleted
                  ? 'Ended'
                  : stats.isCycleUpcoming
                  ? 'Upcoming'
                  : 'Today'}
              </span>
              <span>{endTick}</span>
            </div>
          </div>

          {/* Highlighted summary metrics */}
          <div className="relative grid grid-cols-2 rounded-2xl border border-teal-300/60 dark:border-teal-400/30 bg-gradient-to-br from-teal-50 via-cyan-50/75 to-indigo-50/80 dark:from-teal-950/75 dark:via-cyan-950/55 dark:to-indigo-950/70 overflow-hidden shadow-[0_4px_16px_rgba(13,148,136,0.08),inset_0_1px_0_rgba(255,255,255,0.7)] dark:shadow-[0_4px_18px_rgba(20,184,166,0.12),inset_0_1px_0_rgba(255,255,255,0.06)]">
            <div className="p-3.5 border-r border-teal-900/12 dark:border-teal-200/15">
              <p className="text-[26px] sm:text-3xl font-bold leading-none text-slate-900 dark:text-white tabular-nums">
                {formatCycleDays(stats.workingDaysRemaining)}
              </p>
              <p className="mt-1.5 text-xs font-semibold text-teal-950/85 dark:text-teal-100/85 leading-tight">
                Working Days Left
              </p>
            </div>
            <div className="p-3.5">
              <p className="text-[26px] sm:text-3xl font-bold leading-none bg-gradient-to-r from-teal-700 via-cyan-700 to-indigo-700 dark:from-teal-200 dark:via-cyan-200 dark:to-indigo-200 bg-clip-text text-transparent tabular-nums">
                {formatCycleDays(stats.netWorkingDaysRemaining)}
              </p>
              <p className="mt-1.5 text-xs font-semibold text-teal-950/85 dark:text-teal-100/85 leading-tight">
                Net Work Days
              </p>
              {hasPlannedLeave && (
                <p className="mt-0.5 text-[10.5px] text-teal-900/70 dark:text-cyan-100/70 tabular-nums">
                  after {formatCycleDays(stats.plannedLeaveDaysRemaining)} planned leave{' '}
                  {stats.plannedLeaveDaysRemaining === 1 ? 'day' : 'days'}
                </p>
              )}
            </div>
          </div>

          {/* Line-by-line breakdown */}
          <div className="divide-y divide-surface-container rounded-2xl border border-surface-container bg-surface-container-lowest overflow-hidden">
            <div className="flex items-center justify-between px-3.5 py-2.5 text-sm">
              <span className="text-on-surface-variant">Calendar Days Remaining</span>
              <span className="font-semibold text-on-surface tabular-nums">
                {stats.calendarDaysRemaining}
              </span>
            </div>
            <div className="flex items-center justify-between px-3.5 py-2.5 text-sm">
              <span className="text-on-surface-variant">Minus Weekends (Sat &amp; Sun)</span>
              <span className="font-medium text-on-surface-variant tabular-nums">
                {stats.weekendDaysRemaining > 0 ? `-${stats.weekendDaysRemaining}` : '0'}
              </span>
            </div>
            <div className="flex items-center justify-between px-3.5 py-2.5 text-sm">
              <span className="text-on-surface-variant">Minus Public &amp; Special Holidays</span>
              <span className="font-medium text-on-surface-variant tabular-nums">
                {stats.weekdayHolidaysRemaining > 0 ? `-${stats.weekdayHolidaysRemaining}` : '0'}
              </span>
            </div>
            <div className="flex items-center justify-between px-3.5 py-2.5 text-sm bg-gradient-to-r from-slate-100/90 via-cyan-50/40 to-slate-100/90 dark:from-white/5 dark:via-cyan-500/8 dark:to-white/5">
              <span className="font-semibold text-on-surface">Working Days Remaining</span>
              <span className="font-bold text-on-surface tabular-nums">
                {formatCycleDays(stats.workingDaysRemaining)}
              </span>
            </div>
            <div className="flex items-center justify-between px-3.5 py-2.5 text-sm">
              <span className="text-on-surface-variant">
                Minus Planned Leave (incl. half days)
              </span>
              <span
                className={`font-semibold tabular-nums ${
                  hasPlannedLeave
                    ? 'text-amber-700 dark:text-amber-300'
                    : 'text-on-surface-variant'
                }`}
              >
                {hasPlannedLeave ? `-${formatCycleDays(stats.plannedLeaveDaysRemaining)}` : '0'}
              </span>
            </div>
            <div className="flex items-center justify-between px-3.5 py-3 text-sm bg-gradient-to-r from-teal-500/12 via-cyan-500/14 to-indigo-500/14 dark:from-teal-500/22 dark:via-cyan-500/20 dark:to-indigo-500/24">
              <span className="font-bold text-slate-900 dark:text-teal-50">Net Working Days</span>
              <span className="font-bold text-base bg-gradient-to-r from-teal-700 via-cyan-700 to-indigo-700 dark:from-teal-200 dark:via-cyan-200 dark:to-indigo-200 bg-clip-text text-transparent tabular-nums">
                {formatCycleDays(stats.netWorkingDaysRemaining)}
              </span>
            </div>
          </div>

          {/* Compact unbooked balance summary */}
          <p className="text-center text-xs text-on-surface-variant tabular-nums">
            Unbooked balance: {formatCycleDays(alAvailable)} Annual ·{' '}
            {formatCycleDays(slAvailable)} Sick · {formatCycleDays(coAvailable)} Comp-off
          </p>
        </div>

        {/* Footer */}
        <footer className="px-4 sm:px-5 pt-2 pb-4 sm:pb-5 pb-safe shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="w-full h-11 rounded-xl bg-gradient-to-r from-teal-600 via-cyan-600 to-indigo-600 dark:from-teal-400 dark:via-cyan-400 dark:to-indigo-400 text-white dark:text-slate-950 text-sm font-bold shadow-[0_6px_18px_rgba(13,148,136,0.28)] dark:shadow-[0_6px_20px_rgba(34,211,238,0.22)] hover:opacity-95 active:scale-[0.99] transition-all cursor-pointer"
          >
            Close
          </button>
        </footer>
      </div>
    </div>
  );
};

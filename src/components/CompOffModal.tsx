import React, { useEffect } from 'react';
import { useLeave } from '../context/LeaveContext';
import { addDaysToDate, formatDateDDMMYYYY } from '../data/singaporeHolidays2026';
import { useModalScrollLock } from '../hooks/useModalScrollLock';

function daysUntil(targetIso: string, todayIso: string): number {
  const a = new Date(todayIso + 'T00:00:00').getTime();
  const b = new Date(targetIso + 'T00:00:00').getTime();
  return Math.round((b - a) / 86400000);
}

export const CompOffModal: React.FC = () => {
  const {
    isCompOffModalOpen, setIsCompOffModalOpen, coAvailable, coUsed,
    autoCompOffEarned, manualCompOffCredits, crossedSaturdayHolidays, records, compOffCreditUsage,
    futureSaturdayHolidays, excludedHolidayDates, todayDateStr,
    cycleStartDateStr, cycleEndDateStr,
  } = useLeave();
  useModalScrollLock(isCompOffModalOpen);

  useEffect(() => {
    if (!isCompOffModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsCompOffModalOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isCompOffModalOpen, setIsCompOffModalOpen]);

  if (!isCompOffModalOpen) return null;

  const credited = crossedSaturdayHolidays.filter(h => !excludedHolidayDates.includes(h.date));
  const upcoming = futureSaturdayHolidays.filter(h => !excludedHolidayDates.includes(h.date));
  const totalCredited = autoCompOffEarned + manualCompOffCredits;
  const number = (value: number) => Number.isInteger(value) ? String(value) : value.toFixed(1);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-xs p-0 sm:p-4"
      onClick={() => setIsCompOffModalOpen(false)}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="compoff-ledger-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg md:max-w-2xl lg:max-w-3xl max-h-[88dvh] rounded-t-3xl sm:rounded-3xl bg-surface-card shadow-2xl border border-surface-container flex flex-col overflow-hidden"
      >
        <div className="sm:hidden flex justify-center pt-2.5 pb-0.5 shrink-0" aria-hidden="true">
          <div className="w-10 h-1 rounded-full bg-outline-variant/60" />
        </div>

        <header className="shrink-0 flex items-start justify-between gap-3 px-4 sm:px-5 pt-3.5 sm:pt-5 pb-3.5 bg-gradient-to-br from-teal-50/90 via-cyan-50/55 to-indigo-50/65 dark:from-teal-950/70 dark:via-cyan-950/45 dark:to-indigo-950/55 border-b border-teal-200/50 dark:border-teal-400/15">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-teal-600 via-cyan-600 to-indigo-600 dark:from-teal-400 dark:via-cyan-400 dark:to-indigo-400 text-white dark:text-slate-950 flex items-center justify-center shrink-0 shadow-sm">
              <span aria-hidden="true" className="material-symbols-outlined text-[22px]">more_time</span>
            </div>
            <div className="min-w-0">
              <h2 id="compoff-ledger-title" className="text-base font-bold text-slate-900 dark:text-teal-50">Comp-Off Ledger</h2>
              <p className="mt-0.5 text-xs text-teal-900/75 dark:text-cyan-100/75 tabular-nums">{formatDateDDMMYYYY(cycleStartDateStr)} – {formatDateDDMMYYYY(cycleEndDateStr)}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setIsCompOffModalOpen(false)}
            aria-label="Close modal"
            className="w-9 h-9 shrink-0 rounded-full bg-white/75 dark:bg-white/10 hover:bg-white dark:hover:bg-white/18 border border-teal-200/60 dark:border-white/15 flex items-center justify-center text-slate-700 dark:text-teal-50 cursor-pointer transition-colors"
          >
            <span aria-hidden="true" className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </header>

        <div data-testid="ledger-scroll" className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 sm:p-5 flex flex-col gap-4">
          <div className="rounded-2xl bg-leave-compoff-container text-leave-compoff-on-container p-4 border border-leave-compoff/15 shadow-2xs">
            <p className="text-xs font-semibold">Available balance</p>
            <p className="mt-1 text-3xl font-bold tabular-nums">{number(coAvailable)} <span className="text-sm font-medium">day{coAvailable === 1 ? '' : 's'}</span></p>
            <p className="mt-1 text-xs">{number(coUsed)} used · Upcoming credits are not included.</p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-2xl border border-emerald-200/80 dark:border-emerald-800/45 bg-emerald-50/80 dark:bg-emerald-950/20 p-3">
              <p className="flex items-center gap-1.5 text-xs font-semibold text-emerald-800 dark:text-emerald-300"><span aria-hidden="true" className="material-symbols-outlined text-[16px]">check_circle</span>Credited</p>
              <p className="mt-1 text-2xl font-bold text-on-surface tabular-nums">{number(totalCredited)}</p>
              <p className="mt-0.5 text-[11px] text-on-surface-variant">Already earned</p>
            </div>
            <div className="rounded-2xl border border-cyan-200/80 dark:border-cyan-800/45 bg-cyan-50/80 dark:bg-cyan-950/20 p-3">
              <p className="flex items-center gap-1.5 text-xs font-semibold text-cyan-900 dark:text-cyan-300"><span aria-hidden="true" className="material-symbols-outlined text-[16px]">schedule</span>Upcoming</p>
              <p className="mt-1 text-2xl font-bold text-on-surface tabular-nums">{upcoming.length}</p>
              <p className="mt-0.5 text-[11px] text-on-surface-variant">Not yet credited</p>
            </div>
          </div>

          <section aria-label="Credited comp-offs" className="rounded-2xl border border-emerald-200/80 dark:border-emerald-800/40 overflow-hidden shrink-0">
            <div className="p-3 bg-emerald-50/80 dark:bg-emerald-950/20 border-b border-emerald-200/70 dark:border-emerald-800/40">
              <h3 className="text-sm font-bold text-emerald-800 dark:text-emerald-300">Credited Comp-Offs</h3>
              <p className="mt-1 text-xs text-on-surface-variant">Earned credits. Each holiday covers 1 day or two half days. The remaining balance stays available within its leave window.</p>
            </div>
            <ul className="divide-y divide-surface-container">
              {credited.map(h => {
                const end = addDaysToDate(h.date, 90);
                const usage = compOffCreditUsage.get(h.date) || [];
                const remaining = Math.max(0, 1 - usage.reduce((sum, p) => sum + p.days, 0));
                const daysLeft = daysUntil(end, todayDateStr);
                const expiringSoon = remaining > 0 && daysLeft >= 0 && daysLeft <= 30;
                return <li key={h.date} className="p-3 bg-surface-container-low flex flex-col gap-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <p className="min-w-0 text-sm font-semibold text-on-surface break-words">{h.name}</p>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {expiringSoon && (
                        <span className="rounded-full px-2 py-0.5 text-[10px] font-bold bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 tabular-nums">
                          {daysLeft === 0 ? 'Ends today' : `${daysLeft}d left`}
                        </span>
                      )}
                      <span className="rounded-full px-2 py-0.5 text-[10px] font-semibold bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300">+1 Credited</span>
                    </div>
                  </div>
                  <p className="text-xs text-on-surface-variant">Holiday: {formatDateDDMMYYYY(h.date)}</p>
                  {usage.map((part, i) => <p key={i} className="text-xs text-on-surface font-medium">{part.days} day used on {formatDateDDMMYYYY(part.leaveDate)}{part.days === 0.5 ? ' · ' + (records.find(r => r.id === part.recordId)?.halfDay?.toUpperCase() || 'Half Day') : ''}</p>)}
                  <p className="text-xs text-on-surface-variant tabular-nums">{number(remaining)} day remaining</p>
                  <p className="text-[11px] text-on-surface-variant tabular-nums">90-day leave window: {formatDateDDMMYYYY(h.date)} – {formatDateDDMMYYYY(end)}{end <= todayDateStr ? ' · Window ended' : ''}</p>
                </li>;
              })}
              {manualCompOffCredits > 0 && <li className="p-3 text-sm text-on-surface">Manual credits: {number(manualCompOffCredits)}</li>}
            </ul>
            {credited.length === 0 && manualCompOffCredits === 0 && <p className="p-3 text-xs text-on-surface-variant">No comp-offs have been credited yet.</p>}
          </section>

          <section aria-label="Upcoming comp-offs" className="rounded-2xl border border-cyan-200/80 dark:border-cyan-800/40 overflow-hidden shrink-0">
            <div className="p-3 bg-cyan-50/80 dark:bg-cyan-950/20 border-b border-cyan-200/70 dark:border-cyan-800/40">
              <h3 className="text-sm font-bold text-cyan-900 dark:text-cyan-300">Upcoming Comp-Offs</h3>
              <p className="mt-1 text-xs text-on-surface-variant">Scheduled holidays. These do not increase your available balance yet.</p>
            </div>
            <ul className="divide-y divide-surface-container">
              {upcoming.map(h => <li key={h.date} className="p-3 bg-surface-container-low flex flex-col gap-1.5">
                <div className="flex items-start justify-between gap-2">
                  <p className="min-w-0 text-sm font-semibold text-on-surface break-words">{h.name}</p>
                  <span className="shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold bg-cyan-100 dark:bg-cyan-950 text-cyan-900 dark:text-cyan-300">Upcoming</span>
                </div>
                <p className="text-xs text-on-surface-variant tabular-nums">Holiday: {formatDateDDMMYYYY(h.date)}</p>
                <p className="text-[11px] text-on-surface-variant tabular-nums">+1 credit after {formatDateDDMMYYYY(h.date)}.</p>
              </li>)}
            </ul>
            {upcoming.length === 0 && <p className="p-3 text-xs text-on-surface-variant">No upcoming comp-offs in this leave cycle.</p>}
          </section>
        </div>
        <footer className="shrink-0 px-4 sm:px-5 pt-2.5 pb-4 sm:pb-5 pb-safe border-t border-surface-container">
          <button
            type="button"
            onClick={() => setIsCompOffModalOpen(false)}
            className="w-full h-11 rounded-xl bg-gradient-to-r from-teal-600 via-cyan-600 to-indigo-600 dark:from-teal-400 dark:via-cyan-400 dark:to-indigo-400 text-white dark:text-slate-950 text-sm font-bold shadow-[0_6px_18px_rgba(13,148,136,0.22)] hover:opacity-95 active:scale-[0.99] transition-all cursor-pointer"
          >
            Close
          </button>
        </footer>
      </div>
    </div>
  );
};

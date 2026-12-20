import React, { useEffect, useMemo, useState } from 'react';
import { useLeave } from '../context/LeaveContext';
import { useModalScrollLock } from '../hooks/useModalScrollLock';
import { findLongWeekendOpportunities } from '../utils/longWeekends';
import { buildICSContent } from '../utils/icsExport';
import { triggerDownload } from '../utils/fullBackup';
import { formatDateDDMMYYYY, getShortDayName } from '../data/singaporeHolidays2026';

type FilterMode = 'all' | 'bridge' | 'natural';

function formatShortSpan(iso: string): string {
  const d = new Date(iso + 'T00:00:00');
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });
}

export const LongWeekendsModal: React.FC = () => {
  const {
    isLongWeekendsModalOpen,
    setIsLongWeekendsModalOpen,
    allHolidays,
    records,
    todayDateStr,
    openApplyModal,
    showToast,
  } = useLeave();

  const [filter, setFilter] = useState<FilterMode>('all');
  useModalScrollLock(isLongWeekendsModalOpen);

  useEffect(() => {
    if (!isLongWeekendsModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsLongWeekendsModalOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isLongWeekendsModalOpen, setIsLongWeekendsModalOpen]);

  const opportunities = useMemo(
    () => findLongWeekendOpportunities(allHolidays, todayDateStr, records),
    [allHolidays, todayDateStr, records]
  );

  if (!isLongWeekendsModalOpen) return null;

  const filtered = opportunities.filter((opp) => {
    if (filter === 'bridge') return opp.leaveDaysNeeded > 0;
    if (filter === 'natural') return opp.leaveDaysNeeded === 0;
    return true;
  });

  const bridgeCount = opportunities.filter((o) => o.leaveDaysNeeded > 0).length;
  const naturalCount = opportunities.filter((o) => o.leaveDaysNeeded === 0).length;

  const handlePlanBreak = (bridgeDates: string[], fallbackDate: string) => {
    setIsLongWeekendsModalOpen(false);
    const sorted = [...bridgeDates].sort();
    openApplyModal({
      initialType: 'AL',
      initialStatus: 'planned',
      initialDate: sorted[0] || fallbackDate,
      initialEndDate: sorted.length > 0 ? sorted[sorted.length - 1] : undefined,
    });
  };

  const handleExportICS = () => {
    const ics = buildICSContent(records, allHolidays, {
      includeHolidays: true,
      onlyUpcomingFrom: todayDateStr,
    });
    triggerDownload(ics, `CutiSG_Upcoming_${todayDateStr.slice(0, 4)}.ics`, 'text/calendar;charset=utf-8');
    showToast('Exported upcoming leaves & holidays (.ics).');
  };

  const filters: Array<{ id: FilterMode; label: string; count: number }> = [
    { id: 'all', label: 'All Breaks', count: opportunities.length },
    { id: 'bridge', label: 'Bridge', count: bridgeCount },
    { id: 'natural', label: 'Natural 3d', count: naturalCount },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-xs sm:p-4"
      onClick={() => setIsLongWeekendsModalOpen(false)}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="long-weekends-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg md:max-w-2xl bg-surface-card rounded-t-3xl sm:rounded-3xl shadow-2xl flex flex-col max-h-[90dvh] min-h-0 overflow-hidden border border-surface-container"
      >
        {/* Mobile grab handle */}
        <div className="sm:hidden flex justify-center pt-2.5 pb-0.5 shrink-0" aria-hidden="true">
          <div className="w-10 h-1 rounded-full bg-outline-variant/60" />
        </div>

        {/* Unified teal-cyan-indigo gradient header */}
        <header className="flex items-start gap-3 px-4 sm:px-5 pt-3.5 sm:pt-5 pb-3.5 shrink-0 bg-gradient-to-br from-teal-50/90 via-cyan-50/55 to-indigo-50/65 dark:from-teal-950/70 dark:via-cyan-950/45 dark:to-indigo-950/55 border-b border-teal-200/50 dark:border-teal-400/15">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-teal-600 via-cyan-600 to-indigo-600 dark:from-teal-400 dark:via-cyan-400 dark:to-indigo-400 text-white dark:text-slate-950 flex items-center justify-center shrink-0 shadow-sm">
            <span aria-hidden="true" className="material-symbols-outlined text-[22px]">
              luggage
            </span>
          </div>
          <div className="flex-1 min-w-0">
            <h2
              id="long-weekends-title"
              className="text-base font-bold leading-6 text-slate-900 dark:text-teal-50"
            >
              Long-Weekend Optimizer
            </h2>
            <p className="text-xs leading-5 text-teal-900/75 dark:text-cyan-100/75">
              Turn upcoming public holidays into extended 3–5+ day breaks
            </p>
          </div>
          <button
            type="button"
            aria-label="Close long-weekend optimizer"
            onClick={() => setIsLongWeekendsModalOpen(false)}
            className="w-9 h-9 rounded-full bg-white/75 dark:bg-white/10 hover:bg-white dark:hover:bg-white/18 flex items-center justify-center text-slate-700 dark:text-teal-50 shrink-0 cursor-pointer transition-colors border border-teal-200/60 dark:border-white/15"
          >
            <span aria-hidden="true" className="material-symbols-outlined text-[20px]">
              close
            </span>
          </button>
        </header>

        {/* Filter bar */}
        <div className="px-4 sm:px-5 py-3 border-b border-surface-container shrink-0 bg-surface-card">
          <div
            role="group"
            aria-label="Filter long-weekend opportunities"
            className="grid grid-cols-3 gap-1 rounded-xl bg-surface-container-low p-1"
          >
            {filters.map((f) => {
              const active = filter === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setFilter(f.id)}
                  className={`min-w-0 px-2 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer truncate ${
                    active
                      ? 'bg-gradient-to-r from-teal-600 via-cyan-600 to-indigo-600 dark:from-teal-400 dark:via-cyan-400 dark:to-indigo-400 text-white dark:text-slate-950 shadow-xs'
                      : 'text-on-surface-variant hover:bg-surface-container'
                  }`}
                >
                  {f.label} <span className="opacity-80 tabular-nums">({f.count})</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Scrollable opportunity list */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 sm:p-5 space-y-3">
          {filtered.length === 0 ? (
            <div className="py-10 text-center space-y-2">
              <div className="w-12 h-12 mx-auto rounded-2xl bg-surface-container flex items-center justify-center text-on-surface-variant">
                <span aria-hidden="true" className="material-symbols-outlined text-[26px]">
                  event_available
                </span>
              </div>
              <p className="text-sm font-semibold text-on-surface">
                No breaks match this filter
              </p>
              <p className="text-xs text-on-surface-variant">
                Try switching filters to inspect all upcoming holidays.
              </p>
            </div>
          ) : (
            filtered.map((opp) => {
              const isBridge = opp.leaveDaysNeeded > 0;
              return (
                <div
                  key={opp.id}
                  className="rounded-2xl border border-surface-container bg-surface-container-lowest p-3.5 sm:p-4 shadow-2xs flex flex-col gap-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span aria-hidden="true" className="text-base leading-none">
                          {opp.holidayEmoji}
                        </span>
                        <h3 className="text-sm font-bold text-on-surface leading-snug">
                          {opp.holidayName}
                        </h3>
                        {opp.isSubstitute && (
                          <span className="text-[11px] font-medium text-on-surface-variant">
                            (Sub. off)
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-xs text-on-surface-variant tabular-nums">
                        Break: <strong className="text-on-surface">{formatShortSpan(opp.breakStart)} – {formatShortSpan(opp.breakEnd)}</strong>
                      </p>
                    </div>

                    <div className="shrink-0 text-right tabular-nums">
                      <p className="text-xl font-bold leading-none bg-gradient-to-r from-teal-700 via-cyan-700 to-indigo-700 dark:from-teal-300 dark:via-cyan-300 dark:to-indigo-300 bg-clip-text text-transparent">
                        {opp.totalDaysOff}d
                      </p>
                      <p className="text-[10.5px] font-medium text-on-surface-variant mt-0.5">
                        days off
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-surface-container/80 flex-wrap">
                    <div className="min-w-0 flex-1 text-xs text-on-surface-variant">
                      {!isBridge ? (
                        <span className="font-semibold text-emerald-700 dark:text-emerald-300">
                          Natural break · 0 leave needed
                        </span>
                      ) : opp.alreadyBooked ? (
                        <span className="font-semibold text-emerald-700 dark:text-emerald-300">
                          Already booked ({opp.bridgeDates.map((d) => formatDateDDMMYYYY(d)).join(', ')})
                        </span>
                      ) : (
                        <span className="tabular-nums">
                          Take{' '}
                          <strong className="text-on-surface">
                            {opp.leaveDaysNeeded} day{opp.leaveDaysNeeded > 1 ? 's' : ''}
                          </strong>{' '}
                          ({opp.bridgeDates.map((d) => `${getShortDayName(d)} ${formatShortSpan(d)}`).join(' & ')})
                        </span>
                      )}
                    </div>

                    {isBridge && !opp.alreadyBooked && (
                      <button
                        type="button"
                        onClick={() => handlePlanBreak(opp.bridgeDates, opp.effectiveOffDate)}
                        className="shrink-0 px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-teal-600 via-cyan-600 to-indigo-600 dark:from-teal-400 dark:via-cyan-400 dark:to-indigo-400 text-white dark:text-slate-950 text-xs font-bold shadow-xs hover:opacity-95 active:scale-95 transition-all cursor-pointer"
                      >
                        Plan Break
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer with Calendar Export & Close */}
        <footer className="px-4 sm:px-5 pt-2.5 pb-4 sm:pb-5 pb-safe border-t border-surface-container flex items-center justify-between gap-2.5 shrink-0 bg-surface-container-low/50">
          <button
            type="button"
            onClick={handleExportICS}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-surface-card border border-surface-container text-xs font-semibold text-on-surface hover:bg-surface-container transition-colors cursor-pointer"
          >
            <span aria-hidden="true" className="material-symbols-outlined text-[16px]">
              calendar_add_on
            </span>
            <span>Export .ics</span>
          </button>
          <button
            type="button"
            onClick={() => setIsLongWeekendsModalOpen(false)}
            className="px-5 py-2.5 rounded-xl bg-surface-container-high text-on-surface text-xs font-semibold hover:bg-surface-variant transition-colors cursor-pointer"
          >
            Close
          </button>
        </footer>
      </div>
    </div>
  );
};

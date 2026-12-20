import { TimesheetExportModal } from '../components/TimesheetExportModal';
import { CycleWorkingDaysModal } from '../components/CycleWorkingDaysModal';
import { LopIcon } from '../components/LopIcon';
import React, { useMemo, useState } from 'react';
import { useLeave } from '../context/LeaveContext';
import { formatDateDDMMYYYY, isValidISODate } from '../data/singaporeHolidays2026';
import { LeaveDetailModal, DetailCategory } from '../components/LeaveDetailModal';
import { EmployeeProfileCard } from '../components/EmployeeProfileCard';
import { generateNotifications } from '../utils/notifications';
import { calculateCycleWorkingDaysStats, formatCycleDays } from '../utils/cycleStats';

export const HomeScreen: React.FC = () => {
  const {
    alAvailable,
    accountingWarning,
    slAvailable,
    coAvailable,
    coUsed,
    autoCompOffEarned,
    manualCompOffCredits,
    alLOP,
    slLOP,
    totalLOP,
    specialHolidays,
    allHolidays,
    records,
    saturdayCompOffHolidays,
    expiredHolidayDates,
    expiredCompOffCount,
    upcomingHolidays,
    todayDateStr,
    cycleStartDateStr,
    cycleEndDateStr,
    settings,
    availableCompOffCredits,
    openApplyModal,
    setIsHolidaysModalOpen,
    setIsCompOffModalOpen,
    setIsAddSpecialHolidayOpen,
    setIsLongWeekendsModalOpen,
    setSelectedCalendarDate,
    setCurrentTab
  } = useLeave();

  const [timesheetOpen,setTimesheetOpen]=useState(false);
  const [cycleModalOpen, setCycleModalOpen] = useState(false);
  const [activeDetailCategory, setActiveDetailCategory] = useState<DetailCategory | null>(null);
  const coTotal = autoCompOffEarned + manualCompOffCredits;

  const cycleStats = useMemo(
    () =>
      calculateCycleWorkingDaysStats(
        cycleStartDateStr,
        cycleEndDateStr,
        todayDateStr,
        allHolidays,
        records
      ),
    [cycleStartDateStr, cycleEndDateStr, todayDateStr, allHolidays, records]
  );

  const formatCycleDateLabel = (iso: string) =>
    isValidISODate(iso)
      ? new Date(iso + 'T00:00:00').toLocaleDateString('en-GB', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
        })
      : iso;

  // Show up to 8 upcoming holidays on desktop (first 4 on mobile)
  const displayedUpcomingHolidays = upcomingHolidays.slice(0, 8);

  // Generate contextual notifications to surface celebrations & wishes
  const notifications = generateNotifications(
    settings,
    specialHolidays,
    allHolidays,
    records,
    todayDateStr
  );
  const celebrationWish = notifications.find((n) => n.isCelebration);

  // Unused Comp-Off credits expiring within 30 days
  const expiringCredits = useMemo(() => {
    const todayMs = new Date(todayDateStr + 'T00:00:00').getTime();
    return availableCompOffCredits
      .filter((c) => c.left > 0 && c.end >= todayDateStr)
      .map((c) => {
        const endMs = new Date(c.end + 'T00:00:00').getTime();
        const daysLeft = Math.round((endMs - todayMs) / 86400000);
        return { ...c, daysLeft };
      })
      .filter((c) => c.daysLeft <= 30)
      .sort((a, b) => a.daysLeft - b.daysLeft);
  }, [availableCompOffCredits, todayDateStr]);
  const soonestExpiry = expiringCredits[0];

  return (
    <div className="flex flex-col w-full px-margin md:px-8 pb-6 gap-3 max-w-xl md:max-w-6xl lg:max-w-7xl mx-auto">
      {accountingWarning && <p role="status" className="rounded-xl p-3 text-xs leading-5 bg-alert-warning/10 text-on-surface border border-alert-warning/25">{accountingWarning}</p>}

      <div className="flex flex-col md:grid md:grid-cols-12 md:gap-6 items-start">
        {/* Left Column (Desktop): Profile, Balances, Quick Actions */}
        <div className="md:col-span-7 lg:col-span-8 flex flex-col gap-3 w-full">
          <EmployeeProfileCard settings={settings} today={todayDateStr} onEdit={() => setCurrentTab('settings')} />

          {/* Current Cycle Progress Strip (tappable for full working-day breakdown) */}
          <button
            type="button"
            onClick={() => setCycleModalOpen(true)}
            aria-label={`Current cycle ${formatCycleDateLabel(cycleStartDateStr)} to ${formatCycleDateLabel(cycleEndDateStr)}: ${formatCycleDays(cycleStats.workingDaysRemaining)} working days left, ${formatCycleDays(cycleStats.netWorkingDaysRemaining)} after planned leave. Tap for full breakdown.`}
            className="group relative overflow-hidden w-full text-left rounded-2xl border border-teal-300/60 dark:border-teal-400/30 bg-gradient-to-br from-teal-50 via-cyan-50/75 to-indigo-50/80 dark:from-teal-950/75 dark:via-cyan-950/55 dark:to-indigo-950/70 hover:from-teal-100/80 hover:via-cyan-50 hover:to-indigo-100/75 dark:hover:from-teal-900/70 dark:hover:via-cyan-950/70 dark:hover:to-indigo-900/65 p-3 sm:p-3.5 shadow-[0_4px_18px_rgba(13,148,136,0.10),inset_0_1px_0_rgba(255,255,255,0.8)] dark:shadow-[0_6px_22px_rgba(20,184,166,0.14),inset_0_1px_0_rgba(255,255,255,0.08)] transition-all active:scale-[0.99] cursor-pointer focus-visible:outline-2 focus-visible:outline-primary"
          >
            {/* Subtle luminous corner glow */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -top-10 -right-10 h-28 w-28 rounded-full bg-gradient-to-br from-cyan-400/20 via-indigo-400/15 to-transparent dark:from-cyan-400/18 dark:via-indigo-400/14 blur-xl"
            />

            <div className="relative flex items-center justify-between gap-2 min-w-0">
              <div className="flex items-center gap-2 shrink-0">
                <div className="w-6 h-6 rounded-lg bg-gradient-to-br from-teal-600 via-cyan-600 to-indigo-600 dark:from-teal-400 dark:via-cyan-400 dark:to-indigo-400 text-white dark:text-slate-950 flex items-center justify-center shadow-xs">
                  <span aria-hidden="true" className="material-symbols-outlined text-[15px]">
                    date_range
                  </span>
                </div>
                <span className="text-xs font-bold text-slate-900 dark:text-teal-50 whitespace-nowrap">
                  Current Cycle
                </span>
              </div>
              <div className="flex items-center gap-0.5 min-w-0 text-[11px] font-medium text-teal-900/75 dark:text-teal-100/75">
                <span className="truncate tabular-nums">
                  {formatCycleDateLabel(cycleStartDateStr)} – {formatCycleDateLabel(cycleEndDateStr)}
                </span>
                <span aria-hidden="true" className="material-symbols-outlined text-[16px] shrink-0 transition-transform group-hover:translate-x-0.5">
                  chevron_right
                </span>
              </div>
            </div>

            <div
              className="relative mt-2.5 h-2 w-full rounded-full bg-slate-900/8 dark:bg-white/10 overflow-hidden shadow-inner"
              aria-hidden="true"
            >
              <div
                className="h-full rounded-full bg-gradient-to-r from-teal-600 via-cyan-500 to-indigo-500 dark:from-teal-400 dark:via-cyan-300 dark:to-indigo-400 shadow-[0_0_10px_rgba(34,211,238,0.45)] transition-all duration-300"
                style={{ width: `${cycleStats.elapsedPercent}%` }}
              />
            </div>

            <div className="relative mt-2.5 grid grid-cols-2 items-start">
              <div className="pr-3 border-r border-teal-900/12 dark:border-teal-200/15 min-w-0">
                <p className="text-xl sm:text-2xl font-bold leading-none text-slate-900 dark:text-white tabular-nums">
                  {formatCycleDays(cycleStats.workingDaysRemaining)}
                </p>
                <p className="mt-1 text-[11px] font-semibold text-teal-950/85 dark:text-teal-100/85 leading-tight">
                  Working Days Left
                </p>
                <p className="text-[10px] text-teal-900/65 dark:text-cyan-100/65 leading-tight truncate">
                  excl. weekends &amp; PH
                </p>
              </div>
              <div className="pl-3 min-w-0">
                <p className="text-xl sm:text-2xl font-bold leading-none bg-gradient-to-r from-teal-700 via-cyan-700 to-indigo-700 dark:from-teal-200 dark:via-cyan-200 dark:to-indigo-200 bg-clip-text text-transparent tabular-nums">
                  {formatCycleDays(cycleStats.netWorkingDaysRemaining)}
                </p>
                <p className="mt-1 text-[11px] font-semibold text-teal-950/85 dark:text-teal-100/85 leading-tight">
                  After Planned Leave
                </p>
                <p className="text-[10px] text-teal-900/65 dark:text-cyan-100/65 leading-tight truncate">
                  Tap strip for full breakdown
                </p>
              </div>
            </div>
          </button>

          {/* Comp-Off Expiry Alert Banner (only shown when unused credit expires within 30 days) */}
          {soonestExpiry && (
            <div
              role="status"
              className="rounded-2xl border border-amber-300/80 dark:border-amber-500/35 bg-gradient-to-r from-amber-50 via-orange-50/70 to-amber-50 dark:from-amber-950/45 dark:via-orange-950/30 dark:to-amber-950/40 p-3 flex items-center justify-between gap-2.5 shadow-2xs"
            >
              <div className="flex items-start gap-2.5 min-w-0 flex-1">
                <div className="w-8 h-8 rounded-lg bg-amber-100 dark:bg-amber-900/50 text-amber-800 dark:text-amber-300 flex items-center justify-center shrink-0">
                  <span aria-hidden="true" className="material-symbols-outlined text-[18px]">
                    timer
                  </span>
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-amber-950 dark:text-amber-100 leading-snug">
                    Comp-Off expiring {soonestExpiry.daysLeft === 0 ? 'today' : soonestExpiry.daysLeft === 1 ? 'tomorrow' : `in ${soonestExpiry.daysLeft} days`}
                  </p>
                  <p className="text-[11px] text-amber-900/80 dark:text-amber-200/80 truncate tabular-nums">
                    {Number.isInteger(soonestExpiry.left) ? soonestExpiry.left : soonestExpiry.left.toFixed(1)}d left from {soonestExpiry.name} · ends {formatDateDDMMYYYY(soonestExpiry.end)}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => openApplyModal({ initialType: 'CO' })}
                  className="px-2.5 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap"
                >
                  Book
                </button>
                <button
                  type="button"
                  onClick={() => setIsCompOffModalOpen(true)}
                  aria-label="Open Comp-Off Ledger"
                  className="w-7 h-7 rounded-lg bg-amber-100/80 dark:bg-amber-900/40 text-amber-900 dark:text-amber-200 flex items-center justify-center hover:bg-amber-200/80 cursor-pointer"
                >
                  <span aria-hidden="true" className="material-symbols-outlined text-[16px]">
                    chevron_right
                  </span>
                </button>
              </div>
            </div>
          )}

          {/* Home Screen Greeting Ribbon - Mobile view (under profile card) */}
          {celebrationWish && (
            <div className="md:hidden p-2 px-2.5 rounded-xl bg-gradient-to-r from-amber-500/10 via-cyan-500/10 to-emerald-500/10 border border-amber-500/20 flex items-center gap-2 shadow-2xs">
              <span className="text-base shrink-0">{celebrationWish.emoji || '🎉'}</span>
              <div className="min-w-0 flex-1">
                <span className="text-[12px] font-bold text-on-surface block leading-tight truncate">
                  {celebrationWish.title}
                </span>
                <span className="text-[10.5px] text-on-surface-variant block truncate">
                  {celebrationWish.subtitle}
                </span>
              </div>
            </div>
          )}

          {/* 2. Leave Balance Cards (Clickable to view applied leaves list) */}
          <section className="flex flex-col gap-2">
            <div className="flex items-center justify-between px-1">
              <h2 className="section-heading">Leave Balances</h2>
              <span className="text-[10.5px] text-on-surface-variant">Tap card to view details</span>
            </div>
            <div className="flex flex-col gap-2">
          {/* Annual Leave Card */}
          <article
            onClick={() => setActiveDetailCategory('AL')}
            className="w-full bg-leave-annual-container rounded-xl p-2.5 sm:p-3 min-h-14 shadow-2xs flex items-center justify-between gap-3 text-leave-annual-on-container cursor-pointer hover:opacity-95 active:scale-[0.99] transition-all"
          >
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-surface-container-lowest/80 flex items-center justify-center text-leave-annual shrink-0">
                <span className="material-symbols-outlined text-[18px]" style={{ fontVariationSettings: "'FILL' 1" }}>
                  beach_access
                </span>
              </div>
              <h3 className="text-sm font-semibold text-leave-annual-on-container leading-tight">
                Annual Leave
              </h3>
            </div>
            <div className="flex items-center justify-end gap-0.5 min-w-[4.5rem] shrink-0 text-right tabular-nums">
              <span className="text-lg font-bold text-leave-annual-on-container leading-none">
                {Number.isInteger(alAvailable) ? alAvailable : alAvailable.toFixed(1)}
              </span>
              <span className="text-lg font-bold text-leave-annual-on-container/70 leading-none">
                /{settings.alEntitlement}
              </span>
            </div>
          </article>

          {/* Sick Leave Card */}
          <article
            onClick={() => setActiveDetailCategory('SL')}
            className="w-full bg-leave-sick-container rounded-xl p-2.5 sm:p-3 min-h-14 shadow-2xs flex items-center justify-between gap-3 text-leave-sick-on-container cursor-pointer hover:opacity-95 active:scale-[0.99] transition-all"
          >
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-surface-container-lowest/80 flex items-center justify-center text-leave-sick shrink-0">
                <span className="material-symbols-outlined text-[18px]" style={{ fontVariationSettings: "'FILL' 1" }}>
                  medical_services
                </span>
              </div>
              <h3 className="text-sm font-semibold text-leave-sick-on-container leading-tight">
                Sick Leave
              </h3>
            </div>
            <div className="flex items-center justify-end gap-0.5 min-w-[4.5rem] shrink-0 text-right tabular-nums">
              <span className="text-lg font-bold text-leave-sick-on-container leading-none">
                {Number.isInteger(slAvailable) ? slAvailable : slAvailable.toFixed(1)}
              </span>
              <span className="text-lg font-bold text-leave-sick-on-container/70 leading-none">
                /{settings.slEntitlement}
              </span>
            </div>
          </article>

          {/* Comp-off Leave Card */}
          <article
            onClick={() => setActiveDetailCategory('CO')}
            className="w-full bg-leave-compoff-container rounded-xl p-2.5 sm:p-3 min-h-14 shadow-2xs flex items-center justify-between gap-3 text-leave-compoff-on-container cursor-pointer hover:opacity-95 active:scale-[0.99] transition-all"
          >
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-surface-container-lowest/80 flex items-center justify-center text-leave-compoff shrink-0">
                <span className="material-symbols-outlined text-[18px]" style={{ fontVariationSettings: "'FILL' 1" }}>
                  update
                </span>
              </div>
              <h3 className="text-sm font-semibold text-leave-compoff-on-container leading-tight">
                Comp-off Leave
              </h3>
            </div>
            <div title={`${coAvailable} available, ${coUsed} used`} aria-label={`${coAvailable} available, ${coUsed} used`} className="flex items-center justify-end gap-0.5 min-w-[4.5rem] shrink-0 text-right tabular-nums">
              <span className="text-lg font-bold text-leave-compoff-on-container leading-none">
                {Number.isInteger(coAvailable) ? coAvailable : coAvailable.toFixed(1)}
              </span>
              <span className="text-lg font-bold text-leave-compoff-on-container/70 leading-none">
                /{Number.isInteger(coTotal) ? coTotal : coTotal.toFixed(1)}
              </span>
            </div>
          </article>

          {/* Loss of Pay (LOP) Card */}
          <article
            onClick={() => setActiveDetailCategory('LOP')}
            className="w-full bg-rose-50/90 dark:bg-rose-950/30 rounded-xl p-2.5 sm:p-3 min-h-14 shadow-2xs flex items-center justify-between gap-3 text-rose-950 dark:text-rose-200 border border-rose-200/90 dark:border-rose-800/40 cursor-pointer hover:border-rose-300 active:scale-[0.99] transition-all"
          >
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-rose-100 dark:bg-rose-900/50 flex items-center justify-center text-rose-600 dark:text-rose-300 shrink-0 shadow-2xs border border-rose-200 dark:border-rose-800/40">
                <LopIcon />
              </div>
              <div className="flex items-center gap-1.5 flex-wrap">
                <h3 className="text-sm font-semibold leading-tight">
                  Loss of Pay (LOP)
                </h3>
                {totalLOP > 0 && (
                  <span className="px-1.5 py-0.2 rounded-full bg-rose-600 text-white text-[10px] font-bold">
                    Unpaid
                  </span>
                )}
              </div>
            </div>
            <div className="flex items-center justify-end gap-0.5 min-w-[4.5rem] shrink-0 text-right tabular-nums">
              <span className={`text-lg font-bold leading-none ${totalLOP > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-rose-900/60 dark:text-rose-300/60'}`}>
                {Number.isInteger(totalLOP) ? totalLOP : totalLOP.toFixed(1)}
              </span>
            </div>
          </article>

          {/* Special Holidays Card */}
          <article
            onClick={() => setActiveDetailCategory('SPECIAL')}
            title="Special holidays in the current leave cycle"
            className="w-full bg-purple-50/90 dark:bg-purple-950/30 rounded-xl p-2.5 sm:p-3 min-h-14 shadow-2xs flex items-center justify-between gap-3 text-purple-950 dark:text-purple-200 border border-purple-200/90 dark:border-purple-800/40 cursor-pointer hover:border-purple-300 active:scale-[0.99] transition-all"
          >
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-purple-100 dark:bg-purple-900/50 flex items-center justify-center text-purple-700 dark:text-purple-300 shrink-0 shadow-2xs border border-purple-200 dark:border-purple-800/40">
                <span className="material-symbols-outlined text-[18px]">
                  celebration
                </span>
              </div>
              <div className="flex items-center gap-1.5 flex-wrap">
                <h3 className="text-sm font-semibold leading-tight">
                  Special Holidays
                </h3>
                {specialHolidays.length > 0 && (
                  <span className="px-1.5 py-0.2 rounded-full bg-purple-600 text-white text-[10px] font-bold">
                    Current cycle
                  </span>
                )}
              </div>
            </div>
            <div className="flex items-center justify-end gap-0.5 min-w-[4.5rem] shrink-0 text-right tabular-nums">
              <span className="text-lg font-bold leading-none text-purple-700 dark:text-purple-300">
                {specialHolidays.length}
              </span>
            </div>
          </article>
        </div>
      </section>

      {/* 3. Quick Action Buttons */}
      <section className="flex flex-col gap-2 mt-0.5">
        <div className="flex items-center justify-between px-1">
          <h2 className="section-heading">Quick Actions</h2>
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
          {/* Move to History Tab Button */}
          <button
            type="button"
            onClick={() => setCurrentTab('history')}
            className="w-full flex items-center gap-2.5 p-3 rounded-2xl bg-surface-card border border-surface-container hover:border-teal-300/60 dark:hover:border-teal-400/30 hover:bg-surface-container-low transition-all cursor-pointer text-left shadow-2xs active:scale-[0.99]"
          >
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-teal-600 via-cyan-600 to-indigo-600 dark:from-teal-400 dark:via-cyan-400 dark:to-indigo-400 text-white dark:text-slate-950 flex items-center justify-center shrink-0 shadow-xs">
              <span aria-hidden="true" className="material-symbols-outlined text-[18px]">history</span>
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-on-surface truncate">Leave History</p>
              <p className="text-[10px] text-on-surface-variant truncate">Search &amp; filters</p>
            </div>
          </button>

          {/* Comp-off Ledger Button */}
          <button
            type="button"
            onClick={() => setIsCompOffModalOpen(true)}
            className="w-full flex items-center gap-2.5 p-3 rounded-2xl bg-surface-card border border-surface-container hover:border-emerald-300/60 dark:hover:border-emerald-400/30 hover:bg-surface-container-low transition-all cursor-pointer text-left shadow-2xs active:scale-[0.99]"
          >
            <div className="w-8 h-8 rounded-lg bg-leave-compoff-container text-leave-compoff-on-container flex items-center justify-center shrink-0">
              <span aria-hidden="true" className="material-symbols-outlined text-[18px]">more_time</span>
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-on-surface truncate">Comp-off Ledger</p>
              <p className="text-[10px] text-on-surface-variant truncate">Saturday credits</p>
            </div>
          </button>

          {/* Long Weekends Optimizer Button */}
          <button
            type="button"
            onClick={() => setIsLongWeekendsModalOpen(true)}
            className="w-full flex items-center gap-2.5 p-3 rounded-2xl bg-surface-card border border-surface-container hover:border-indigo-300/60 dark:hover:border-indigo-400/30 hover:bg-surface-container-low transition-all cursor-pointer text-left shadow-2xs active:scale-[0.99]"
          >
            <div className="w-8 h-8 rounded-lg bg-indigo-100 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 flex items-center justify-center shrink-0">
              <span aria-hidden="true" className="material-symbols-outlined text-[18px]">luggage</span>
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-on-surface truncate">Long Weekends</p>
              <p className="text-[10px] text-on-surface-variant truncate">Smart bridge ideas</p>
            </div>
          </button>

          {/* Timesheet Export Button */}
          <button
            type="button"
            aria-label="Timesheet"
            onClick={() => setTimesheetOpen(true)}
            className="w-full flex items-center gap-2.5 p-3 rounded-2xl bg-surface-card border border-surface-container hover:border-cyan-300/60 dark:hover:border-cyan-400/30 hover:bg-surface-container-low transition-all cursor-pointer text-left shadow-2xs active:scale-[0.99]"
          >
            <div className="w-8 h-8 rounded-lg bg-cyan-100 dark:bg-cyan-950/60 text-cyan-800 dark:text-cyan-300 flex items-center justify-center shrink-0">
              <span aria-hidden="true" className="material-symbols-outlined text-[18px]">table_view</span>
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-on-surface truncate">Timesheet</p>
              <p className="text-[10px] text-on-surface-variant truncate">Export monthly Excel</p>
            </div>
          </button>
        </div>
      </section>
    </div>

    {/* Right Column (Desktop): Greeting & Upcoming Public Holidays */}
    <div className="md:col-span-5 lg:col-span-4 flex flex-col gap-3 w-full mt-2 md:mt-0">
      {/* Greeting Ribbon - Desktop view */}
      {celebrationWish && (
        <div className="hidden md:flex p-3 rounded-xl bg-gradient-to-r from-amber-500/10 via-primary-container/20 to-emerald-500/10 border border-amber-500/20 items-center gap-2.5 shadow-2xs">
          <span className="text-xl shrink-0">{celebrationWish.emoji || '🎉'}</span>
          <div className="min-w-0 flex-1">
            <span className="text-xs font-bold text-on-surface block leading-tight truncate">
              {celebrationWish.title}
            </span>
            <span className="text-[11px] text-on-surface-variant block truncate">
              {celebrationWish.subtitle}
            </span>
          </div>
        </div>
      )}

      {/* 5. Upcoming Public Holidays */}
      <section className="flex flex-col gap-2 mt-0.5">
        <div className="flex items-center justify-between px-1">
          <div className="flex items-center gap-1.5">
            <h2 className="section-heading">
              Upcoming Public Holidays
            </h2>
            <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-holiday-public-container text-holiday-public font-bold">
              {upcomingHolidays.length}
            </span>
          </div>

          <button
            onClick={() => setIsHolidaysModalOpen(true)}
            className="text-[11px] text-primary font-semibold hover:underline cursor-pointer"
          >
            View All ({upcomingHolidays.length})
          </button>
        </div>

        {displayedUpcomingHolidays.length > 0 ? (
          <div className="flex flex-col gap-1.5">
            {displayedUpcomingHolidays.map((holiday, idx) => {
              const d = new Date(holiday.date + 'T00:00:00');
              const isSat = d.getDay() === 6;

              const todayObj = new Date(todayDateStr + 'T00:00:00');
              const targetDateObj = new Date(holiday.date + 'T00:00:00');
              const diffTime = targetDateObj.getTime() - todayObj.getTime();
              const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

              let countdownLabel = `${diffDays}d away`;
              if (diffDays === 0) countdownLabel = 'Today';
              else if (diffDays === 1) countdownLabel = 'Tomorrow';

              return (
                <div
                  key={holiday.date}
                  onClick={() => {
                    setSelectedCalendarDate(holiday.date);
                    setIsHolidaysModalOpen(true);
                  }}
                  className={`bg-surface-container-lowest rounded-xl p-2 sm:p-2.5 shadow-2xs flex items-center justify-between transition-transform active:scale-[0.99] border border-surface-container hover:bg-surface-container-low cursor-pointer ${
                    idx >= 4 ? 'hidden md:flex' : ''
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <div className="px-2 py-1 rounded-md bg-holiday-public-container text-holiday-public-on-container flex flex-col items-center justify-center shrink-0">
                      <span className="text-[10.5px] font-bold font-mono leading-tight">
                        {formatDateDDMMYYYY(holiday.date)}
                      </span>
                    </div>
                    <div className="flex flex-col">
                      <div className="flex items-center gap-1 flex-wrap">
                        <span className="text-xs sm:text-sm font-semibold text-on-surface">
                          {holiday.name}
                        </span>
                        <span className="text-xs">{holiday.emoji || '🇸🇬'}</span>
                      </div>
                      <span className="text-[11px] text-on-surface-variant">
                        {holiday.dayOfWeek} {holiday.observedDate ? `• Substitute ${formatDateDDMMYYYY(holiday.observedDate)}` : ''}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-col items-end gap-0.5 shrink-0">
                    <span className="text-[10px] font-medium px-1.5 py-0.2 rounded-full bg-surface-container text-on-surface-variant">
                      {countdownLabel}
                    </span>
                    {isSat ? (
                      <span className="text-[10px] text-leave-compoff font-bold">
                        +1 Comp-Off
                      </span>
                    ) : holiday.isLongWeekend ? (
                      <span className="text-[10px] text-primary font-medium">
                        Long Weekend
                      </span>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="p-4 bg-surface-container-low rounded-xl text-center text-body-sm text-on-surface-variant">
            No further public holidays scheduled for this calendar year.
          </div>
        )}
      </section>
    </div>
  </div>

  {timesheetOpen && <TimesheetExportModal onClose={() => setTimesheetOpen(false)} />}

  <CycleWorkingDaysModal
    isOpen={cycleModalOpen}
    onClose={() => setCycleModalOpen(false)}
    stats={cycleStats}
    alAvailable={alAvailable}
    slAvailable={slAvailable}
    coAvailable={coAvailable}
  />

  {/* Leave Detail Modal on Balance Card Click */}
      {activeDetailCategory && (
        <LeaveDetailModal
          isOpen={Boolean(activeDetailCategory)}
          category={activeDetailCategory}
          onClose={() => setActiveDetailCategory(null)}
          onApplyLeave={() => {
            if (activeDetailCategory === 'CO' && coAvailable <= 0) return;
            openApplyModal({
              initialType: activeDetailCategory === 'SL' ? 'SL' : activeDetailCategory === 'CO' ? 'CO' : 'AL'
            });
          }}
          onAddSpecialHoliday={() => setIsAddSpecialHolidayOpen(true)}
        />
      )}
    </div>
  );
};

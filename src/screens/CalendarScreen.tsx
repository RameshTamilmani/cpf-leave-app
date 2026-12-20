import { effectiveStatus } from '../utils/leaveAccounting';
import { halfDayOnDate } from '../utils/leaveDuration';
import { buildICSContent } from '../utils/icsExport';
import { triggerDownload } from '../utils/fullBackup';
import React, { useState } from 'react';
import { useLeave } from '../context/LeaveContext';
import { formatDateDDMMYYYY, getShortDayName, isWeekend } from '../data/singaporeHolidays2026';
import { getMonthEntries } from '../utils/calendarEntries';

const monthNames = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const weekdays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const leaveLabels: Record<string, string> = {
  AL: 'Annual Leave',
  SL: 'Sick Leave',
  CO: 'Comp-off Leave',
  CL: 'Comp-off Leave',
  LOP: 'Loss of Pay (LOP)'
};
const leaveColors: Record<string, string> = {
  AL: 'bg-leave-annual-container text-leave-annual-on-container',
  SL: 'bg-leave-sick-container text-leave-sick-on-container',
  CO: 'bg-leave-compoff-container text-leave-compoff-on-container',
  CL: 'bg-leave-compoff-container text-leave-compoff-on-container',
  LOP: 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-200'
};

export const CalendarScreen: React.FC = () => {
  const {
    records,
    selectedCalendarDate,
    setSelectedCalendarDate,
    allHolidays,
    todayDateStr,
    openApplyModal,
    setIsLongWeekendsModalOpen,
    showToast,
  } = useLeave();
  const [monthDate, setMonthDate] = useState(() => new Date(selectedCalendarDate + 'T00:00:00'));
  const year = monthDate.getFullYear();
  const month = monthDate.getMonth();
  const monthTitle = `${monthNames[month]} ${year}`;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const offset = (new Date(year, month, 1).getDay() + 6) % 7;
  const entries = getMonthEntries(year, month, allHolidays, records);
  const navigate = (delta: number) => setMonthDate(new Date(year, month + delta, 1));
  const today = () => {
    setMonthDate(new Date(todayDateStr + 'T00:00:00'));
    setSelectedCalendarDate(todayDateStr);
  };

  // Quick-book metadata for the currently selected date
  const selectedHoliday = allHolidays.find(
    (h) => h.date === selectedCalendarDate || h.observedDate === selectedCalendarDate
  );
  const selectedIsWeekend = isWeekend(selectedCalendarDate);
  const selectedIsWorkingDay = !selectedHoliday && !selectedIsWeekend;
  const selectedDayLabel = getShortDayName(selectedCalendarDate);

  const handleExportCalendar = () => {
    const ics = buildICSContent(records, allHolidays, {
      includeHolidays: true,
      onlyUpcomingFrom: todayDateStr,
    });
    triggerDownload(ics, `CutiSG_Calendar_${year}.ics`, 'text/calendar;charset=utf-8');
    showToast('Exported calendar (.ics) with upcoming leaves & holidays.');
  };

  return (
    <div className="flex flex-col w-full px-margin md:px-8 gap-3.5 pb-8 max-w-xl md:max-w-6xl lg:max-w-7xl mx-auto">
      {/* Month Navigator with subtle gradient wash */}
      <div className="flex items-center justify-between gap-1.5 rounded-2xl border border-teal-200/60 dark:border-teal-400/20 bg-gradient-to-r from-teal-50/85 via-cyan-50/55 to-indigo-50/70 dark:from-teal-950/65 dark:via-cyan-950/45 dark:to-indigo-950/60 p-2 shadow-2xs">
        <button type="button" aria-label="Previous Month" onClick={() => navigate(-1)} className="w-9 h-9 shrink-0 rounded-full flex items-center justify-center text-slate-700 dark:text-teal-50 hover:bg-white/70 dark:hover:bg-white/10 cursor-pointer transition-colors">
          <span aria-hidden="true" className="material-symbols-outlined text-[22px]">chevron_left</span>
        </button>
        <h1 className="flex-1 min-w-0 text-base sm:text-xl font-bold text-slate-900 dark:text-teal-50 tracking-tight text-center">{monthTitle}</h1>
        <button type="button" onClick={today} className="px-3 h-9 rounded-full bg-gradient-to-r from-teal-600 via-cyan-600 to-indigo-600 dark:from-teal-400 dark:via-cyan-400 dark:to-indigo-400 text-white dark:text-slate-950 text-xs font-bold hover:opacity-95 shadow-2xs cursor-pointer transition-opacity">Today</button>
        <button type="button" aria-label="Next Month" onClick={() => navigate(1)} className="w-9 h-9 shrink-0 rounded-full flex items-center justify-center text-slate-700 dark:text-teal-50 hover:bg-white/70 dark:hover:bg-white/10 cursor-pointer transition-colors">
          <span aria-hidden="true" className="material-symbols-outlined text-[22px]">chevron_right</span>
        </button>
      </div>

      {/* Compact Planning & Export Toolbar */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setIsLongWeekendsModalOpen(true)}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-surface-card border border-surface-container hover:border-teal-300/60 dark:hover:border-teal-400/30 text-xs font-semibold text-on-surface shadow-2xs transition-colors cursor-pointer"
        >
          <span aria-hidden="true" className="material-symbols-outlined text-[16px] text-indigo-600 dark:text-indigo-300">luggage</span>
          <span>Long Weekends</span>
        </button>
        <button
          type="button"
          onClick={handleExportCalendar}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-surface-card border border-surface-container hover:border-teal-300/60 dark:hover:border-teal-400/30 text-xs font-semibold text-on-surface shadow-2xs transition-colors cursor-pointer"
        >
          <span aria-hidden="true" className="material-symbols-outlined text-[16px] text-teal-700 dark:text-cyan-300">calendar_add_on</span>
          <span>Export .ics</span>
        </button>
      </div>

      <div className="flex flex-col md:grid md:grid-cols-12 md:gap-6 items-start">
        {/* Left Column: Calendar Grid */}
        <div className="w-full md:col-span-7 lg:col-span-8">
          <section aria-label={monthTitle + ' calendar'} className="rounded-2xl border border-surface-container bg-surface-card p-2.5 sm:p-3.5 shadow-2xs">
            <div className="grid grid-cols-7 gap-1 text-center mb-2">
              {weekdays.map((day, index) => <span key={day} className={`text-[11px] sm:text-xs font-semibold ${index > 4 ? 'text-weekend-header font-bold' : 'text-on-surface-variant'}`}>{day}</span>)}
            </div>
            <div className="grid grid-cols-7 gap-1">
              {Array.from({ length: offset }, (_, i) => <div key={'blank-' + i} aria-hidden="true" />)}
              {Array.from({ length: daysInMonth }, (_, i) => {
                const day = i + 1;
                const date = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
                const dayEntries = entries.filter(entry => entry.date === date);
                const holiday = dayEntries.find(entry => entry.holiday);
                const leaves = dayEntries.filter(entry => entry.record).map(entry => entry.record!);
                const leave = leaves[0];
                const leaveSummary = leaves.map(r => leaveLabels[r.type] + (halfDayOnDate(r, date) ? ', Half Day (' + halfDayOnDate(r, date)!.toUpperCase() + ')' : '')).join('; ');
                const leaveBadge = leaves.map(r => (r.type === 'CL' ? 'CO' : r.type) + (halfDayOnDate(r, date) ? ' ' + halfDayOnDate(r, date)!.toUpperCase() : '')).join(' / ');
                const weekend = (offset + i) % 7 > 4;
                const selected = selectedCalendarDate === date;
                const isToday = date === todayDateStr;
                const color = holiday ? 'bg-holiday-public-container text-holiday-public-on-container border border-holiday-public/20'
                  : leave ? `${leaveColors[leave.type]} border border-current/20`
                  : weekend ? 'bg-weekend-surface text-weekend-on-surface border border-weekend-border font-semibold'
                  : 'bg-surface-container-low text-on-surface border border-transparent hover:border-teal-300/60 dark:hover:border-teal-400/30';
                return (
                  <button type="button" key={date} onClick={() => setSelectedCalendarDate(date)}
                    aria-label={`${formatDateDDMMYYYY(date)}${holiday ? ', ' + holiday.title : leave ? ', ' + leaveSummary : ''}${isToday ? ', Today' : ''}`}
                    aria-pressed={selected} aria-current={isToday ? 'date' : undefined}
                    className={`min-w-0 aspect-square rounded-xl flex flex-col items-center justify-center gap-0.5 text-xs sm:text-sm font-semibold cursor-pointer transition-all ${color} ${selected ? 'ring-2 ring-teal-600 dark:ring-cyan-400 ring-inset shadow-xs' : ''} ${isToday ? 'font-bold outline outline-1 outline-teal-600 dark:outline-cyan-400 -outline-offset-1' : ''}`}>
                    <span className="tabular-nums">{day}</span>
                    <span aria-hidden="true" className="text-[8px] sm:text-[10px] leading-tight font-medium break-words px-0.5">{holiday ? 'PH' : leave ? leaveBadge : isToday ? 'Today' : '\u00a0'}</span>
                  </button>
                );
              })}
            </div>
          </section>
        </div>

        {/* Right Column: Selected Date Quick-Book & Month's Agenda */}
        <div className="w-full md:col-span-5 lg:col-span-4 mt-4 md:mt-0 flex flex-col gap-3">
          {/* Quick-Book Card for Selected Date */}
          <section
            aria-label="Selected date action"
            className="rounded-2xl border border-teal-200/60 dark:border-teal-400/20 bg-gradient-to-br from-teal-50/75 via-cyan-50/45 to-indigo-50/60 dark:from-teal-950/60 dark:via-cyan-950/40 dark:to-indigo-950/55 p-3.5 shadow-2xs flex items-center justify-between gap-3"
          >
            <div className="min-w-0">
              <p className="text-xs font-bold text-slate-900 dark:text-teal-50 tabular-nums">
                {formatDateDDMMYYYY(selectedCalendarDate)}
                {selectedDayLabel ? ` (${selectedDayLabel})` : ''}
              </p>
              <p className="text-[11px] text-teal-900/75 dark:text-cyan-100/75 truncate mt-0.5">
                {selectedHoliday
                  ? `${selectedHoliday.name} · Non-working`
                  : selectedIsWeekend
                  ? 'Weekend · Non-working day'
                  : 'Working day · Ready to book'}
              </p>
            </div>
            {selectedIsWorkingDay && (
              <button
                type="button"
                onClick={() => openApplyModal({ initialDate: selectedCalendarDate, initialType: 'AL' })}
                className="shrink-0 px-3.5 py-2 rounded-xl bg-gradient-to-r from-teal-600 via-cyan-600 to-indigo-600 dark:from-teal-400 dark:via-cyan-400 dark:to-indigo-400 text-white dark:text-slate-950 text-xs font-bold shadow-xs hover:opacity-95 active:scale-95 transition-all cursor-pointer whitespace-nowrap"
              >
                Apply Leave
              </button>
            )}
          </section>

          <section aria-label="Monthly holidays and leave history" className="rounded-2xl border border-surface-container bg-surface-card shadow-2xs overflow-hidden">
            <div className="p-3 sm:p-4 border-b border-surface-container bg-surface-container-low/50">
              <h2 className="text-sm sm:text-base font-bold text-on-surface">Holidays &amp; Leave History</h2>
              <p className="text-xs text-on-surface-variant mt-0.5">{monthTitle}</p>
            </div>
            {entries.length === 0 ? (
              <p className="p-4 text-sm text-on-surface-variant">No holidays or leave entries this month.</p>
            ) : (
              <ul className="divide-y divide-surface-container">
                {entries.map(entry => {
                  const date = new Date(entry.date + 'T00:00:00');
                  const label = entry.holiday ? entry.holiday.isSpecial ? 'Special Holiday' : 'Public Holiday' : leaveLabels[entry.record!.type];
                  const color = entry.holiday ? 'bg-holiday-public-container text-holiday-public-on-container' : leaveColors[entry.record!.type];
                  const half = entry.record ? halfDayOnDate(entry.record, entry.date) : null;
                  return (
                    <li key={entry.id} data-date={entry.date} className="flex items-start gap-3 p-3 sm:p-4">
                      <time dateTime={entry.date} aria-label={formatDateDDMMYYYY(entry.date)} className="w-11 shrink-0 rounded-xl bg-surface-container-low py-1.5 text-center tabular-nums">
                        <span className="block text-lg leading-6 font-bold text-on-surface">{date.getDate()}</span>
                        <span className={`block text-[10px] ${date.getDay() === 0 || date.getDay() === 6 ? 'text-weekend-header font-semibold' : 'text-on-surface-variant'}`}>{weekdays[(date.getDay() + 6) % 7]}</span>
                      </time>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold leading-5 text-on-surface break-words">{entry.title}</p>
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 mt-1">
                          <span className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${color}`}>{label}</span>
                          {entry.record && <span className="text-xs text-on-surface-variant capitalize">{effectiveStatus(entry.record, todayDateStr)}{half ? ` · Half Day (${half.toUpperCase()})` : ''}</span>}
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};

import type { LeaveRecord, PublicHoliday } from '../types/leave';
import { addDaysToDate, isValidISODate, isWeekend } from '../data/singaporeHolidays2026';
import { halfDayOnDate, workingLeaveDates } from './leaveDuration';

export interface CycleWorkingDaysStats {
  cycleStart: string;
  cycleEnd: string;
  totalCalendarDays: number;
  elapsedCalendarDays: number;
  elapsedPercent: number;
  calendarDaysRemaining: number;
  weekendDaysRemaining: number;
  weekdayHolidaysRemaining: number;
  workingDaysRemaining: number;
  plannedLeaveDaysRemaining: number;
  netWorkingDaysRemaining: number;
  isCycleCompleted: boolean;
  isCycleUpcoming: boolean;
}

export function formatCycleDays(value: number): string {
  const rounded = Math.round(value * 2) / 2;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

/**
 * Counts remaining calendar days, weekends, weekday holidays, working days,
 * and net working days (after deducting booked/planned leave incl. half days)
 * within the active leave cycle starting from `today` (inclusive).
 */
export function calculateCycleWorkingDaysStats(
  cycleStart: string,
  cycleEnd: string,
  today: string,
  holidays: PublicHoliday[],
  records: LeaveRecord[]
): CycleWorkingDaysStats {
  if (!isValidISODate(cycleStart) || !isValidISODate(cycleEnd) || cycleEnd < cycleStart) {
    return {
      cycleStart,
      cycleEnd,
      totalCalendarDays: 0,
      elapsedCalendarDays: 0,
      elapsedPercent: 0,
      calendarDaysRemaining: 0,
      weekendDaysRemaining: 0,
      weekdayHolidaysRemaining: 0,
      workingDaysRemaining: 0,
      plannedLeaveDaysRemaining: 0,
      netWorkingDaysRemaining: 0,
      isCycleCompleted: true,
      isCycleUpcoming: false,
    };
  }

  let totalCalendarDays = 0;
  for (let d = cycleStart; d <= cycleEnd; d = addDaysToDate(d, 1)) {
    totalCalendarDays++;
  }

  const isCycleCompleted = isValidISODate(today) && today > cycleEnd;
  const isCycleUpcoming = isValidISODate(today) && today < cycleStart;

  if (isCycleCompleted) {
    return {
      cycleStart,
      cycleEnd,
      totalCalendarDays,
      elapsedCalendarDays: totalCalendarDays,
      elapsedPercent: 100,
      calendarDaysRemaining: 0,
      weekendDaysRemaining: 0,
      weekdayHolidaysRemaining: 0,
      workingDaysRemaining: 0,
      plannedLeaveDaysRemaining: 0,
      netWorkingDaysRemaining: 0,
      isCycleCompleted: true,
      isCycleUpcoming: false,
    };
  }

  const holidayDateSet = new Set<string>();
  for (const h of holidays) {
    if (isValidISODate(h.date)) holidayDateSet.add(h.date);
    if (h.observedDate && isValidISODate(h.observedDate)) holidayDateSet.add(h.observedDate);
  }

  const rangeStart = isCycleUpcoming || !isValidISODate(today) ? cycleStart : today;
  let calendarDaysRemaining = 0;
  let weekendDaysRemaining = 0;
  let weekdayHolidaysRemaining = 0;
  const remainingWorkingDates = new Set<string>();

  for (let d = rangeStart; d <= cycleEnd; d = addDaysToDate(d, 1)) {
    calendarDaysRemaining++;
    if (isWeekend(d)) {
      weekendDaysRemaining++;
    } else if (holidayDateSet.has(d)) {
      weekdayHolidaysRemaining++;
    } else {
      remainingWorkingDates.add(d);
    }
  }

  const workingDaysRemaining = remainingWorkingDates.size;

  // Sum booked/planned leave falling on remaining working dates, capped at 1 day per date
  // so complementary AM + PM half-days combine cleanly into 1.0 day.
  const leaveByDate = new Map<string, number>();
  let legacyUnassignedHalfDays = 0;

  for (const r of records) {
    if (r.endDate < rangeStart || r.startDate > cycleEnd) continue;
    const allDates = workingLeaveDates(r.startDate, r.endDate, holidays);
    const insideDates = allDates.filter((d) => remainingWorkingDates.has(d));
    if (insideDates.length === 0) continue;

    // Legacy multi-day half-day record without an explicit halfDayDate
    if (!r.halfDayDate && r.days % 1 === 0.5 && r.startDate !== r.endDate) {
      if (insideDates.length === allDates.length) {
        for (const d of insideDates) {
          leaveByDate.set(d, Math.min(1, (leaveByDate.get(d) || 0) + 1));
        }
        legacyUnassignedHalfDays += 0.5;
      } else {
        for (const d of insideDates) {
          leaveByDate.set(d, Math.min(1, (leaveByDate.get(d) || 0) + 1));
        }
      }
      continue;
    }

    for (const d of insideDates) {
      const portion =
        allDates.length === 1
          ? Math.min(1, Math.max(0, Number(r.days) || 0))
          : halfDayOnDate(r, d)
          ? 0.5
          : 1;
      leaveByDate.set(d, Math.min(1, (leaveByDate.get(d) || 0) + portion));
    }
  }

  let plannedLeaveRaw = 0;
  for (const amount of leaveByDate.values()) {
    plannedLeaveRaw += amount;
  }
  plannedLeaveRaw = Math.max(0, plannedLeaveRaw - legacyUnassignedHalfDays);

  const plannedLeaveDaysRemaining = Math.min(
    workingDaysRemaining,
    Math.round(plannedLeaveRaw * 2) / 2
  );
  const netWorkingDaysRemaining = Math.max(
    0,
    Math.round((workingDaysRemaining - plannedLeaveDaysRemaining) * 2) / 2
  );

  const elapsedCalendarDays = Math.max(0, totalCalendarDays - calendarDaysRemaining);
  const elapsedPercent =
    totalCalendarDays > 0
      ? Math.min(100, Math.max(0, Math.round((elapsedCalendarDays / totalCalendarDays) * 100)))
      : 0;

  return {
    cycleStart,
    cycleEnd,
    totalCalendarDays,
    elapsedCalendarDays,
    elapsedPercent,
    calendarDaysRemaining,
    weekendDaysRemaining,
    weekdayHolidaysRemaining,
    workingDaysRemaining,
    plannedLeaveDaysRemaining,
    netWorkingDaysRemaining,
    isCycleCompleted: false,
    isCycleUpcoming,
  };
}

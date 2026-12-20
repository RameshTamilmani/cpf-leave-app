import type { LeaveRecord, PublicHoliday } from '../types/leave';
import { addDaysToDate, isValidISODate, isWeekend } from '../data/singaporeHolidays2026';
import { workingLeaveDates } from './leaveDuration';

export interface LongWeekendOpportunity {
  id: string;
  holidayName: string;
  holidayEmoji: string;
  holidayDate: string;
  /** Effective day off (observedDate if weekend substitute, else holidayDate) */
  effectiveOffDate: string;
  isSubstitute: boolean;
  /** Full continuous break span (inclusive) */
  breakStart: string;
  breakEnd: string;
  totalDaysOff: number;
  /** Minimal bridge working dates to take off (0 = natural 3-day weekend) */
  bridgeDates: string[];
  leaveDaysNeeded: number;
  /** True if every suggested bridge date already has a leave record */
  alreadyBooked: boolean;
}

function daysBetweenInclusive(start: string, end: string): number {
  const s = new Date(start + 'T00:00:00').getTime();
  const e = new Date(end + 'T00:00:00').getTime();
  return Math.round((e - s) / 86400000) + 1;
}

/**
 * Finds upcoming Singapore public/substitute holidays that form natural long weekends
 * or unlock 4–5+ day breaks with 1–2 bridge leave days.
 */
export function findLongWeekendOpportunities(
  holidays: PublicHoliday[],
  today: string,
  records: LeaveRecord[] = [],
  horizonDays = 365
): LongWeekendOpportunity[] {
  if (!isValidISODate(today)) return [];
  const horizonEnd = addDaysToDate(today, horizonDays);

  const offDateSet = new Set<string>();
  for (const h of holidays) {
    if (isValidISODate(h.date)) offDateSet.add(h.date);
    if (h.observedDate && isValidISODate(h.observedDate)) offDateSet.add(h.observedDate);
  }

  const bookedWorkingDates = new Set<string>();
  for (const r of records) {
    for (const d of workingLeaveDates(r.startDate, r.endDate, holidays)) {
      bookedWorkingDates.add(d);
    }
  }

  const isOffDay = (date: string) => isWeekend(date) || offDateSet.has(date);

  const seenEffective = new Set<string>();
  const opportunities: LongWeekendOpportunity[] = [];

  const sorted = [...holidays]
    .map((h) => ({
      holiday: h,
      effectiveOffDate:
        h.observedDate && isValidISODate(h.observedDate) ? h.observedDate : h.date,
      isSubstitute: Boolean(h.observedDate && isValidISODate(h.observedDate)),
    }))
    .filter(
      ({ effectiveOffDate }) =>
        isValidISODate(effectiveOffDate) &&
        effectiveOffDate >= today &&
        effectiveOffDate <= horizonEnd &&
        !isWeekend(effectiveOffDate)
    )
    .sort((a, b) => a.effectiveOffDate.localeCompare(b.effectiveOffDate));

  for (const { holiday, effectiveOffDate, isSubstitute } of sorted) {
    if (seenEffective.has(effectiveOffDate)) continue;
    seenEffective.add(effectiveOffDate);

    const dayOfWeek = new Date(effectiveOffDate + 'T00:00:00').getDay(); // 1=Mon..5=Fri
    let bridgeDates: string[] = [];
    let breakStart = effectiveOffDate;
    let breakEnd = effectiveOffDate;

    if (dayOfWeek === 5) {
      // Friday holiday -> natural Fri–Sun (3 days)
      breakStart = effectiveOffDate;
      breakEnd = addDaysToDate(effectiveOffDate, 2);
    } else if (dayOfWeek === 1) {
      // Monday holiday -> natural Sat–Mon (3 days)
      breakStart = addDaysToDate(effectiveOffDate, -2);
      breakEnd = effectiveOffDate;
    } else if (dayOfWeek === 4) {
      // Thursday holiday -> take Friday for 4-day Thu–Sun break
      const fri = addDaysToDate(effectiveOffDate, 1);
      bridgeDates = isOffDay(fri) ? [] : [fri];
      breakStart = effectiveOffDate;
      breakEnd = addDaysToDate(effectiveOffDate, 3);
    } else if (dayOfWeek === 2) {
      // Tuesday holiday -> take Monday for 4-day Sat–Tue break
      const mon = addDaysToDate(effectiveOffDate, -1);
      bridgeDates = isOffDay(mon) ? [] : [mon];
      breakStart = addDaysToDate(effectiveOffDate, -3);
      breakEnd = effectiveOffDate;
    } else if (dayOfWeek === 3) {
      // Wednesday holiday -> take Thu & Fri for 5-day Wed–Sun break
      const thu = addDaysToDate(effectiveOffDate, 1);
      const fri = addDaysToDate(effectiveOffDate, 2);
      bridgeDates = [thu, fri].filter((d) => !isOffDay(d));
      breakStart = effectiveOffDate;
      breakEnd = addDaysToDate(effectiveOffDate, 4);
    }

    // Extend break span outward across any adjacent weekends or holidays
    while (isOffDay(addDaysToDate(breakStart, -1))) {
      breakStart = addDaysToDate(breakStart, -1);
    }
    while (isOffDay(addDaysToDate(breakEnd, 1))) {
      breakEnd = addDaysToDate(breakEnd, 1);
    }

    const totalDaysOff = daysBetweenInclusive(breakStart, breakEnd);
    const leaveDaysNeeded = bridgeDates.length;
    const alreadyBooked =
      leaveDaysNeeded > 0 && bridgeDates.every((d) => bookedWorkingDates.has(d));

    opportunities.push({
      id: `${effectiveOffDate}-${holiday.name}`,
      holidayName: holiday.name,
      holidayEmoji: holiday.emoji || '🇸🇬',
      holidayDate: holiday.date,
      effectiveOffDate,
      isSubstitute,
      breakStart,
      breakEnd,
      totalDaysOff,
      bridgeDates,
      leaveDaysNeeded,
      alreadyBooked,
    });
  }

  return opportunities;
}

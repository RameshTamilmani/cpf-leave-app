import type { LeaveRecord, PublicHoliday } from '../types/leave';
import { addDaysToDate, isValidISODate } from '../data/singaporeHolidays2026';
import { halfDaySummary } from './leaveDuration';

function toICSDate(iso: string): string {
  return iso.replace(/-/g, '');
}

function escapeICSText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
}

function formatDTStamp(date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return (
    `${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}` +
    `T${pad(date.getUTCHours())}${pad(date.getUTCMinutes())}${pad(date.getUTCSeconds())}Z`
  );
}

const TYPE_LABEL: Record<string, string> = {
  AL: 'Annual Leave',
  SL: 'Sick Leave',
  CO: 'Comp-Off Leave',
  CL: 'Comp-Off Leave',
};

/**
 * Generates an RFC-5545 compliant .ics calendar string containing booked leaves
 * and Singapore public/special holidays for import into Google, Apple, or Outlook Calendar.
 */
export function buildICSContent(
  records: LeaveRecord[],
  holidays: PublicHoliday[],
  options: { includeHolidays?: boolean; onlyUpcomingFrom?: string; now?: Date } = {}
): string {
  const { includeHolidays = true, onlyUpcomingFrom, now = new Date() } = options;
  const stamp = formatDTStamp(now);
  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//CutiSG//Leave Tracker//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'X-WR-CALNAME:CutiSG Leave & Holidays',
  ];

  const sortedRecords = [...records]
    .filter((r) => isValidISODate(r.startDate) && isValidISODate(r.endDate))
    .filter((r) => !onlyUpcomingFrom || r.endDate >= onlyUpcomingFrom)
    .sort((a, b) => a.startDate.localeCompare(b.startDate));

  for (const r of sortedRecords) {
    const label = TYPE_LABEL[r.type] || 'Leave';
    const half = halfDaySummary(r);
    const custom =
      r.title && r.title.trim().toLowerCase() !== label.toLowerCase() ? ` - ${r.title.trim()}` : '';
    const summary = `${label}${custom}${half ? ' (Half Day)' : ''}`;
    const descParts = [`Duration: ${r.days} day${r.days === 1 ? '' : 's'}`, `Status: ${r.status}`];
    if (half) descParts.push(half);
    if (r.notes) descParts.push(`Notes: ${r.notes}`);

    lines.push('BEGIN:VEVENT');
    lines.push(`UID:cutisg-leave-${escapeICSText(r.id)}@cutisg.local`);
    lines.push(`DTSTAMP:${stamp}`);
    lines.push(`DTSTART;VALUE=DATE:${toICSDate(r.startDate)}`);
    // RFC-5545 all-day DTEND is exclusive
    lines.push(`DTEND;VALUE=DATE:${toICSDate(addDaysToDate(r.endDate, 1))}`);
    lines.push(`SUMMARY:${escapeICSText(summary)}`);
    lines.push(`DESCRIPTION:${escapeICSText(descParts.join('\n'))}`);
    lines.push('CATEGORIES:Leave');
    lines.push('TRANSP:TRANSPARENT');
    lines.push('END:VEVENT');
  }

  if (includeHolidays) {
    const seen = new Set<string>();
    const sortedHols = [...holidays]
      .filter((h) => isValidISODate(h.date))
      .sort((a, b) => a.date.localeCompare(b.date));

    for (const h of sortedHols) {
      const effectiveDate =
        h.observedDate && isValidISODate(h.observedDate) ? h.observedDate : h.date;
      if (onlyUpcomingFrom && effectiveDate < onlyUpcomingFrom) continue;
      const uidKey = `${effectiveDate}-${h.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
      if (seen.has(uidKey)) continue;
      seen.add(uidKey);

      const summary = h.isSpecial
        ? `${h.name} (Special Holiday)`
        : h.observedDate
        ? `${h.name} (Substitute PH)`
        : `${h.name} (Public Holiday)`;

      lines.push('BEGIN:VEVENT');
      lines.push(`UID:cutisg-ph-${uidKey}@cutisg.local`);
      lines.push(`DTSTAMP:${stamp}`);
      lines.push(`DTSTART;VALUE=DATE:${toICSDate(effectiveDate)}`);
      lines.push(`DTEND;VALUE=DATE:${toICSDate(addDaysToDate(effectiveDate, 1))}`);
      lines.push(`SUMMARY:${escapeICSText(summary)}`);
      lines.push(`DESCRIPTION:${escapeICSText(h.description || 'Singapore Public Holiday')}`);
      lines.push('CATEGORIES:Public Holiday');
      lines.push('TRANSP:TRANSPARENT');
      lines.push('END:VEVENT');
    }
  }

  lines.push('END:VCALENDAR');
  return lines.join('\r\n') + '\r\n';
}

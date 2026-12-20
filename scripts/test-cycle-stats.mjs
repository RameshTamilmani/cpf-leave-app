import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calculateCycleWorkingDaysStats, formatCycleDays } from '../src/utils/cycleStats.ts';

const sampleHolidays = [
  { date: '2026-12-25', name: 'Christmas Day', dayOfWeek: 'Friday', isLongWeekend: true, description: '' },
  { date: '2027-01-01', name: "New Year's Day", dayOfWeek: 'Friday', isLongWeekend: true, description: '' },
  { date: '2026-12-26', name: 'Saturday Holiday', dayOfWeek: 'Saturday', isLongWeekend: false, description: '' },
  {
    date: '2027-02-07',
    observedDate: '2027-02-08',
    name: 'Sunday Observed Holiday',
    dayOfWeek: 'Sunday',
    isLongWeekend: true,
    description: '',
  },
];

test('breaks down calendar days, weekends, weekday/substitute holidays, and planned leave accurately', () => {
  const records = [
    {
      id: 'full-1',
      title: 'Annual Leave',
      type: 'AL',
      startDate: '2026-12-21',
      endDate: '2026-12-22',
      days: 2,
      status: 'planned',
      createdAt: '2026-12-01',
    },
    {
      id: 'half-am',
      title: 'Morning Errand',
      type: 'AL',
      startDate: '2026-12-23',
      endDate: '2026-12-23',
      days: 0.5,
      halfDay: 'am',
      halfDayDate: '2026-12-23',
      status: 'planned',
      createdAt: '2026-12-01',
    },
  ];

  // Window: Mon 2026-12-21 to Sun 2026-12-27 (7 days)
  // Weekends: Sat 26 (also holiday — must NOT be double counted) & Sun 27 => 2 weekend days
  // Weekday holidays: Fri 25 => 1
  // Working days remaining: Mon 21, Tue 22, Wed 23, Thu 24 => 4
  // Planned leave: 2 (Mon–Tue) + 0.5 (Wed AM) = 2.5 => Net = 1.5
  const stats = calculateCycleWorkingDaysStats('2026-12-14', '2026-12-27', '2026-12-21', sampleHolidays, records);

  assert.equal(stats.totalCalendarDays, 14);
  assert.equal(stats.elapsedCalendarDays, 7);
  assert.equal(stats.elapsedPercent, 50);
  assert.equal(stats.calendarDaysRemaining, 7);
  assert.equal(stats.weekendDaysRemaining, 2);
  assert.equal(stats.weekdayHolidaysRemaining, 1);
  assert.equal(stats.workingDaysRemaining, 4);
  assert.equal(stats.plannedLeaveDaysRemaining, 2.5);
  assert.equal(stats.netWorkingDaysRemaining, 1.5);
  assert.equal(
    stats.calendarDaysRemaining - stats.weekendDaysRemaining - stats.weekdayHolidaysRemaining,
    stats.workingDaysRemaining
  );
  assert.equal(formatCycleDays(stats.netWorkingDaysRemaining), '1.5');
});

test('caps complementary AM and PM half-days on the same date to 1.0 and counts substitute Monday holidays', () => {
  const records = [
    {
      id: 'am',
      title: 'AM Leave',
      type: 'AL',
      startDate: '2027-02-09',
      endDate: '2027-02-09',
      days: 0.5,
      halfDay: 'am',
      halfDayDate: '2027-02-09',
      status: 'planned',
      createdAt: '2027-01-01',
    },
    {
      id: 'pm',
      title: 'PM Leave',
      type: 'SL',
      startDate: '2027-02-09',
      endDate: '2027-02-09',
      days: 0.5,
      halfDay: 'pm',
      halfDayDate: '2027-02-09',
      status: 'taken',
      createdAt: '2027-01-01',
    },
  ];

  // Sat 2027-02-06 to Tue 2027-02-09 (4 days)
  // Sat 6 & Sun 7 => 2 weekends
  // Mon 8 => observed substitute holiday => 1 weekday holiday
  // Tue 9 => 1 working day minus (0.5 + 0.5) => 0 net working days
  const stats = calculateCycleWorkingDaysStats('2027-02-01', '2027-02-09', '2027-02-06', sampleHolidays, records);

  assert.equal(stats.weekendDaysRemaining, 2);
  assert.equal(stats.weekdayHolidaysRemaining, 1);
  assert.equal(stats.workingDaysRemaining, 1);
  assert.equal(stats.plannedLeaveDaysRemaining, 1);
  assert.equal(stats.netWorkingDaysRemaining, 0);
});

test('clips leaves spanning today and handles completed cycles cleanly', () => {
  const spanning = [
    {
      id: 'span',
      title: 'Year-end trip',
      type: 'AL',
      startDate: '2026-12-29',
      endDate: '2027-01-05',
      days: 5,
      status: 'taken',
      createdAt: '2026-12-01',
    },
  ];

  // Today Fri 2027-01-01 (PH), end Tue 2027-01-05
  // Remaining working days: Mon 4, Tue 5 => 2 days (both covered by spanning leave)
  const active = calculateCycleWorkingDaysStats('2026-06-13', '2027-01-05', '2027-01-01', sampleHolidays, spanning);
  assert.equal(active.weekdayHolidaysRemaining, 1);
  assert.equal(active.workingDaysRemaining, 2);
  assert.equal(active.plannedLeaveDaysRemaining, 2);
  assert.equal(active.netWorkingDaysRemaining, 0);

  const completed = calculateCycleWorkingDaysStats('2025-06-13', '2026-06-12', '2026-12-20', sampleHolidays, []);
  assert.equal(completed.isCycleCompleted, true);
  assert.equal(completed.elapsedPercent, 100);
  assert.equal(completed.workingDaysRemaining, 0);
  assert.equal(completed.netWorkingDaysRemaining, 0);
});

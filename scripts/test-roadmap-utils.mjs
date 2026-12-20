import assert from 'node:assert/strict';
import test from 'node:test';
import { findLongWeekendOpportunities } from '../src/utils/longWeekends.ts';
import { buildFullBackup, serializeFullBackup, validateFullBackup } from '../src/utils/fullBackup.ts';
import { buildICSContent } from '../src/utils/icsExport.ts';

test('findLongWeekendOpportunities detects natural 3-day, 1-day bridge, and 2-day bridge breaks', () => {
  const holidays = [
    // Friday -> natural Fri-Sun (3d)
    { date: '2026-04-03', name: 'Good Friday', dayOfWeek: 'Friday' },
    // Thursday -> 1-day bridge Fri -> Thu-Sun (4d)
    { date: '2026-05-14', name: 'Thursday Test PH', dayOfWeek: 'Thursday' },
    // Tuesday -> 1-day bridge Mon -> Sat-Tue (4d)
    { date: '2026-05-19', name: 'Tuesday Test PH', dayOfWeek: 'Tuesday' },
    // Wednesday -> 2-day bridge Thu+Fri -> Wed-Sun (5d)
    { date: '2026-05-27', name: 'Wednesday Test PH', dayOfWeek: 'Wednesday' },
    // Sunday with Monday substitute -> natural Sat-Mon (3d)
    { date: '2026-08-09', observedDate: '2026-08-10', name: 'National Day', dayOfWeek: 'Sunday' },
  ];

  const records = [
    {
      id: 'rec-1',
      type: 'AL',
      title: 'Annual Leave',
      startDate: '2026-05-15',
      endDate: '2026-05-15',
      days: 1,
      status: 'planned',
      createdAt: '2026-01-01T00:00:00Z',
    },
  ];

  const opps = findLongWeekendOpportunities(holidays, '2026-04-01', records, 180);
  assert.equal(opps.length, 5);

  const gf = opps.find((o) => o.holidayName === 'Good Friday');
  assert.equal(gf.leaveDaysNeeded, 0);
  assert.equal(gf.totalDaysOff, 3);
  assert.equal(gf.breakStart, '2026-04-03');
  assert.equal(gf.breakEnd, '2026-04-05');

  const thu = opps.find((o) => o.holidayName === 'Thursday Test PH');
  assert.equal(thu.leaveDaysNeeded, 1);
  assert.deepEqual(thu.bridgeDates, ['2026-05-15']);
  assert.equal(thu.totalDaysOff, 4);
  assert.equal(thu.alreadyBooked, true);

  const tue = opps.find((o) => o.holidayName === 'Tuesday Test PH');
  assert.equal(tue.leaveDaysNeeded, 1);
  assert.deepEqual(tue.bridgeDates, ['2026-05-18']);
  assert.equal(tue.totalDaysOff, 4);
  assert.equal(tue.alreadyBooked, false);

  const wed = opps.find((o) => o.holidayName === 'Wednesday Test PH');
  assert.equal(wed.leaveDaysNeeded, 2);
  assert.deepEqual(wed.bridgeDates, ['2026-05-28', '2026-05-29']);
  assert.equal(wed.totalDaysOff, 5);

  const nd = opps.find((o) => o.holidayName === 'National Day');
  assert.equal(nd.isSubstitute, true);
  assert.equal(nd.effectiveOffDate, '2026-08-10');
  assert.equal(nd.totalDaysOff, 3);
  assert.equal(nd.leaveDaysNeeded, 0);
});

test('fullBackup round-trip preserves settings, records, special holidays, and rejects malformed files', () => {
  const settings = { userName: 'Alex Tan', employeeId: 'EMP-99', alEntitlement: 12, slEntitlement: 12 };
  const records = [
    {
      id: 'r1',
      type: 'AL',
      title: 'Trip',
      startDate: '2026-06-15',
      endDate: '2026-06-16',
      days: 2,
      status: 'planned',
      createdAt: '2026-01-01T00:00:00Z',
    },
  ];
  const specials = [
    {
      id: 's1',
      name: 'Company Day',
      date: '2026-07-10',
      dayOfWeek: 'Friday',
      isSpecial: true,
      createdAt: '2026-01-01T00:00:00Z',
    },
  ];

  const backup = buildFullBackup(settings, records, specials, 2);
  const serialized = serializeFullBackup(backup);
  const restored = validateFullBackup(serialized);

  assert.equal(restored.app, 'CutiSG');
  assert.equal(restored.schemaVersion, 1);
  assert.equal(restored.settings.userName, 'Alex Tan');
  assert.equal(restored.records.length, 1);
  assert.equal(restored.specialHolidays.length, 1);
  assert.equal(restored.manualCompOffCredits, 2);

  assert.throws(() => validateFullBackup(''), /empty/i);
  assert.throws(() => validateFullBackup('{bad json'), /not valid json/i);
  assert.throws(() => validateFullBackup(JSON.stringify({ app: 'OtherApp', schemaVersion: 1 })), /unsupported/i);
  assert.throws(
    () =>
      validateFullBackup(
        JSON.stringify({
          app: 'CutiSG',
          schemaVersion: 1,
          settings: {},
          specialHolidays: [],
          records: [{ type: 'INVALID', startDate: '2026-06-01', endDate: '2026-06-01', days: 1, status: 'planned' }],
        })
      ),
    /unknown leave type/i
  );
  assert.throws(
    () =>
      validateFullBackup(
        JSON.stringify({
          app: 'CutiSG',
          schemaVersion: 1,
          settings: {},
          specialHolidays: [],
          records: [{ type: 'AL', startDate: '2026-06-05', endDate: '2026-06-01', days: 1, status: 'planned' }],
        })
      ),
    /invalid dates/i
  );
});

test('buildICSContent generates RFC-5545 compliant CRLF calendar with exclusive DTEND and escaped text', () => {
  const records = [
    {
      id: 'past-1',
      type: 'AL',
      title: 'Old Trip',
      startDate: '2025-01-02',
      endDate: '2025-01-03',
      days: 2,
      status: 'taken',
      createdAt: '2025-01-01T00:00:00Z',
    },
    {
      id: 'up-1',
      type: 'AL',
      title: 'Team; Offsite, SG',
      startDate: '2026-06-15',
      endDate: '2026-06-16',
      days: 2,
      status: 'planned',
      notes: 'Line 1\nLine 2',
      createdAt: '2026-05-01T00:00:00Z',
    },
  ];
  const holidays = [
    { date: '2026-08-09', observedDate: '2026-08-10', name: 'National Day', dayOfWeek: 'Sunday' },
  ];

  const ics = buildICSContent(records, holidays, {
    includeHolidays: true,
    onlyUpcomingFrom: '2026-01-01',
    now: new Date('2026-01-01T00:00:00Z'),
  });

  assert.ok(ics.startsWith('BEGIN:VCALENDAR\r\n'));
  assert.ok(ics.endsWith('END:VCALENDAR\r\n'));
  assert.ok(!ics.includes('Old Trip'));
  assert.ok(ics.includes('DTSTART;VALUE=DATE:20260615\r\n'));
  assert.ok(ics.includes('DTEND;VALUE=DATE:20260617\r\n'));
  assert.ok(ics.includes('SUMMARY:Annual Leave - Team\\; Offsite\\, SG\r\n'));
  assert.ok(ics.includes('Line 1\\nLine 2'));
  assert.ok(ics.includes('SUMMARY:National Day (Substitute PH)\r\n'));
  assert.ok(ics.includes('DTSTART;VALUE=DATE:20260810\r\n'));
  assert.ok(ics.includes('DTEND;VALUE=DATE:20260811\r\n'));
});

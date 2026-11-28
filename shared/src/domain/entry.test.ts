import { describe, expect, it } from 'vitest';
import { addDays } from '../lib/calendar-date.js';
import {
  durationMinutes,
  formatDuration,
  isValidClockTime,
  minutesToHours,
  rangesOverlap,
} from '../lib/clock-time.js';
import {
  ENTRY_TYPE_LABELS,
  ENTRY_TYPES,
  entryTypesFor,
  isWorkedTime,
  requiredReference,
  usesStatus,
} from './entry.js';

describe('clock times (NFR18: 24-hour HH:mm)', () => {
  it.each(['00:00', '09:05', '23:59'])('accepts %s', (time) => {
    expect(isValidClockTime(time)).toBe(true);
  });

  it.each(['24:00', '9:05', '12:60', '12.30', ''])('rejects %j', (time) => {
    expect(isValidClockTime(time)).toBe(false);
  });
});

describe('server-computed duration (EMP09, DR03)', () => {
  it('counts the minutes between start and end', () => {
    expect(durationMinutes('09:00', '10:30')).toBe(90);
    expect(durationMinutes('13:15', '13:20')).toBe(5);
  });

  it('shows hours with two decimals (UI09)', () => {
    expect(minutesToHours(90)).toBe(1.5);
    expect(minutesToHours(20)).toBe(0.33);
    expect(minutesToHours(0)).toBe(0);
  });
});

describe('overlapping entries (D03)', () => {
  const tenToNoon = { startTime: '10:00', endTime: '12:00' };

  it.each([
    ['inside', '10:30', '11:00'],
    ['covering', '09:00', '13:00'],
    ['across the start', '09:00', '10:30'],
    ['across the end', '11:30', '12:30'],
  ])('detects an entry %s another', (_label, startTime, endTime) => {
    expect(rangesOverlap({ startTime, endTime }, tenToNoon)).toBe(true);
  });

  it('allows entries that only touch end to start', () => {
    expect(rangesOverlap({ startTime: '12:00', endTime: '13:00' }, tenToNoon)).toBe(false);
    expect(rangesOverlap({ startTime: '09:00', endTime: '10:00' }, tenToNoon)).toBe(false);
  });
});

describe('calendar arithmetic (D04)', () => {
  it('moves across month and year boundaries', () => {
    expect(addDays('2026-10-03', -7)).toBe('2026-09-26');
    expect(addDays('2027-01-02', -7)).toBe('2026-12-26');
    expect(addDays('2028-03-01', -1)).toBe('2028-02-29');
  });
});

describe('entry types (D16, Section 6)', () => {
  it('uses the labels the screens show', () => {
    expect(Object.values(ENTRY_TYPE_LABELS)).toEqual([
      'Project Work',
      'Learning/Upskilling',
      'Meeting',
      'Admin/Documentation',
      'Leave/Off',
      'Bench',
      'Talked with a team',
      'Other',
    ]);
  });

  it('needs a project only for Project Work and a skill only for Learning/Upskilling', () => {
    expect(requiredReference('project_work')).toBe('project');
    expect(requiredReference('learning')).toBe('skill');
    for (const type of ['meeting', 'admin_documentation', 'leave_off', 'bench'] as const) {
      expect(requiredReference(type)).toBeNull();
    }
  });
});

describe('entry types by role (DEC-031)', () => {
  it('offers the Admin only Talked with a team and Other', () => {
    expect(entryTypesFor('admin')).toEqual(['team_talk', 'other']);
  });

  it.each(['employee', 'team_lead'] as const)('keeps the six types for a %s', (role) => {
    expect(entryTypesFor(role)).toEqual([
      'project_work',
      'learning',
      'meeting',
      'admin_documentation',
      'leave_off',
      'bench',
    ]);
  });

  it('labels every type, takes no status for the new two and counts them as worked time', () => {
    for (const type of ENTRY_TYPES) expect(ENTRY_TYPE_LABELS[type]).toBeTruthy();
    expect(usesStatus('team_talk')).toBe(false);
    expect(usesStatus('other')).toBe(false);
    expect(isWorkedTime('team_talk')).toBe(true);
    expect(isWorkedTime('other')).toBe(true);
    expect(requiredReference('team_talk')).toBe('team');
    expect(requiredReference('other')).toBeNull();
  });
});

describe('durations as hours and minutes (DEC-039)', () => {
  it.each([
    [0, '0m'],
    [5, '5m'],
    [45, '45m'],
    [60, '1h'],
    [90, '1h 30m'],
    [121, '2h 1m'],
    [720, '12h'],
    [60_000, '1,000h'],
  ])('writes %i minutes as %s', (minutes, text) => {
    expect(formatDuration(minutes)).toBe(text);
  });

  it('rounds to whole minutes and keeps the sign of a negative difference', () => {
    expect(formatDuration(89.6)).toBe('1h 30m');
    expect(formatDuration(-90)).toBe('-1h 30m');
  });
});

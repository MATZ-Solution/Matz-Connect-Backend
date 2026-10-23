import { describe, expect, it } from 'vitest';
import { durationLabel, endAfter, latestEndTime } from './entry-times';

describe('endAfter', () => {
  it('adds the minutes to the start time', () => {
    expect(endAfter('09:00', 15)).toBe('09:15');
    expect(endAfter('09:45', 30)).toBe('10:15');
    expect(endAfter('11:00', 120)).toBe('13:00');
  });

  it('gives nothing when the start is not a time yet', () => {
    expect(endAfter('', 60)).toBeNull();
    expect(endAfter('9', 60)).toBeNull();
  });

  it('never passes midnight, because an entry cannot cross it (D03)', () => {
    expect(endAfter('23:30', 15)).toBe('23:45');
    expect(endAfter('23:30', 30)).toBeNull();
    expect(endAfter('23:00', 120)).toBeNull();
  });
});

describe('durationLabel', () => {
  it('reads as minutes under an hour and hours above', () => {
    expect(durationLabel(15)).toBe('15 min');
    expect(durationLabel(60)).toBe('1 h');
    expect(durationLabel(120)).toBe('2 h');
  });
});

describe('latestEndTime', () => {
  const entries = [
    { id: 'a', endTime: '10:30' },
    { id: 'b', endTime: '17:00' },
    { id: 'c', endTime: '12:00' },
  ];

  it("is when the day's last entry ended", () => {
    expect(latestEndTime(entries)).toBe('17:00');
  });

  it('leaves out the entry being edited', () => {
    expect(latestEndTime(entries, 'b')).toBe('12:00');
  });

  it('is null for a day without entries', () => {
    expect(latestEndTime([])).toBeNull();
  });
});

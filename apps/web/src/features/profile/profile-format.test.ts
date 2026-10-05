import { describe, expect, it } from 'vitest';
import { compareWithPrevious, share, shortDate } from './profile-format';

describe('comparing a person with their own previous period', () => {
  it.each([
    [120, 100, '20% more than the previous period'],
    [75, 100, '25% less than the previous period'],
    [100.2, 100, 'About the same as the previous period'],
    [40, 0, 'Nothing was logged in the previous period'],
    [0, 0, ''],
  ])('says how %s hours compare with %s', (current, previous, expected) => {
    expect(compareWithPrevious(current, previous)).toBe(expected);
  });

  it('says so when work stopped, rather than a bare 100% less', () => {
    expect(compareWithPrevious(0, 30)).toBe(
      'Nothing logged this period, against 30.00 hours before',
    );
  });
});

describe('share of a whole', () => {
  it('is a whole-number percentage, and 0 when there is no whole', () => {
    expect(share(3, 12)).toBe('25%');
    expect(share(1, 3)).toBe('33%');
    expect(share(2, 0)).toBe('0%');
  });
});

describe('short dates', () => {
  it('read as the calendar date, whatever the time zone of the browser', () => {
    expect(shortDate('2026-09-21')).toBe('21 Sep');
    expect(shortDate('2026-01-05')).toBe('5 Jan');
  });
});

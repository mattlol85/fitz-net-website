import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { addDays, daysUntil, formatDate, parseIsoDate, relativeLabel, todayIso, toIsoDate, urgency } from './fridgeDates';

describe('fridgeDates', () => {
  // West of UTC is where new Date('yyyy-MM-dd') shows the day before; every check runs there.
  const originalTz = process.env.TZ;
  beforeAll(() => {
    process.env.TZ = 'America/New_York';
  });
  afterAll(() => {
    process.env.TZ = originalTz;
  });

  it('should read a calendar date as that local day, not UTC midnight', () => {
    const date = parseIsoDate('2026-12-10');
    expect(date.getDate()).toBe(10);
    expect(date.getMonth()).toBe(11);
    expect(toIsoDate(date)).toBe('2026-12-10');
    expect(formatDate('2026-12-10', '2026-12-09')).toMatch(/10/);
  });

  it('should reject dates that do not exist', () => {
    expect(parseIsoDate('2026-02-30')).toBeNull();
    expect(parseIsoDate('12/10/2026')).toBeNull();
    expect(parseIsoDate('')).toBeNull();
    expect(parseIsoDate(undefined)).toBeNull();
  });

  it("should take today from the viewer's calendar late in the evening", () => {
    // 11:30pm on Dec 9 in New York is already Dec 10 in UTC.
    expect(todayIso(new Date(2026, 11, 9, 23, 30))).toBe('2026-12-09');
  });

  it('should count whole days across months, years and daylight saving', () => {
    expect(daysUntil('2026-12-10', '2026-12-09')).toBe(1);
    expect(daysUntil('2026-12-09', '2026-12-09')).toBe(0);
    expect(daysUntil('2026-12-01', '2026-12-09')).toBe(-8);
    expect(daysUntil('2027-01-02', '2026-12-30')).toBe(3);
    expect(daysUntil('2027-03-15', '2027-03-10')).toBe(5);
    expect(daysUntil('2027-11-08', '2027-11-06')).toBe(2);
  });

  it('should add days on the calendar', () => {
    expect(addDays('2026-12-28', 7)).toBe('2027-01-04');
    expect(addDays('2027-03-13', 1)).toBe('2027-03-14');
  });

  it('should band urgency: expired, three days or fewer, then fine', () => {
    expect(urgency(-1)).toBe('expired');
    expect(urgency(0)).toBe('soon');
    expect(urgency(3)).toBe('soon');
    expect(urgency(4)).toBe('ok');
  });

  it('should label how far away the date is', () => {
    expect(relativeLabel(-3)).toBe('expired 3 days ago');
    expect(relativeLabel(-1)).toBe('expired yesterday');
    expect(relativeLabel(0)).toBe('expires today');
    expect(relativeLabel(1)).toBe('tomorrow');
    expect(relativeLabel(5)).toBe('in 5 days');
  });
});

import { describe, expect, it } from 'vitest';
import { checklist, countdown, howLong, humanize, nextDailyReset, nextWeeklyReset } from './resets';

describe('resets', () => {
  it('resets daily content at the next 00:00 UTC', () => {
    expect(nextDailyReset(new Date('2026-12-08T23:59:00Z')).toISOString()).toBe('2026-12-09T00:00:00.000Z');
    expect(nextDailyReset(new Date('2026-12-09T00:00:00Z')).toISOString()).toBe('2026-12-10T00:00:00.000Z');
  });

  it('resets weekly content on Monday at 07:30 UTC', () => {
    // 2026-12-08 is a Tuesday
    expect(nextWeeklyReset(new Date('2026-12-08T12:00:00Z')).toISOString()).toBe('2026-12-14T07:30:00.000Z');
    // Monday before and after the reset
    expect(nextWeeklyReset(new Date('2026-12-14T07:29:00Z')).toISOString()).toBe('2026-12-14T07:30:00.000Z');
    expect(nextWeeklyReset(new Date('2026-12-14T07:30:00Z')).toISOString()).toBe('2026-12-21T07:30:00.000Z');
    // Sunday
    expect(nextWeeklyReset(new Date('2026-12-13T23:00:00Z')).toISOString()).toBe('2026-12-14T07:30:00.000Z');
  });

  it('counts down in days, hours and minutes', () => {
    expect(countdown((3 * 24 + 4) * 3600e3 + 60e3)).toBe('3d 4h');
    expect(countdown(5 * 3600e3 + 12 * 60e3)).toBe('5h 12m');
    expect(countdown(6.5 * 60e3)).toBe('7m');
    expect(countdown(-5)).toBe('0m');
  });
});

describe('checklists', () => {
  it('names ids readably', () => {
    expect(humanize('tequatl_the_sunless')).toBe('Tequatl the Sunless');
    expect(humanize('inquest_golem_mark_ii')).toBe('Inquest Golem Mark II');
    expect(humanize('the_key_of_ahdashim')).toBe('The Key of Ahdashim');
  });

  it('marks the ids the account has done', () => {
    expect(checklist(['a', 'b'], ['b', 'gone'])).toEqual([
      { id: 'a', name: 'A', done: false },
      { id: 'b', name: 'B', done: true },
    ]);
  });
});

describe('howLong', () => {
  it('words a least-time estimate', () => {
    expect(howLong(8 / 24)).toBe('8 hours');
    expect(howLong(3 + 8 / 24)).toBe('3 days and 8 hours');
    expect(howLong(1)).toBe('1 day');
    expect(howLong(16)).toBe('16 days');
    expect(howLong(49)).toBe('about 7 weeks');
  });
});

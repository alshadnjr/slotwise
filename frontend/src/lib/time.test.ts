import { describe, expect, it } from 'vitest';
import { campusInstant, countdown, dateKey, dayOver, time } from './time';

describe('campus time', () => {
  it('shows 12-hour India time', () => expect(time('2027-01-05T12:30:00.000Z')).toBe('6:00 PM'));
  it('rolls the date at India midnight', () =>
    expect(dateKey(Date.parse('2027-01-05T19:00:00Z'))).toBe('2027-01-06'));
  it('builds an instant from campus clock time', () =>
    expect(campusInstant('2027-01-05', '06:00').toISOString()).toBe('2027-01-05T00:30:00.000Z'));
  it('formats countdowns', () => expect(countdown(61_000)).toBe('01:01'));
  it('calls a day over once its last slot has started', () => {
    const slots = [{ start: '2027-01-05T12:30:00.000Z' }, { start: '2027-01-05T15:30:00.000Z' }];
    expect(dayOver(slots, Date.parse('2027-01-05T15:29:00Z'))).toBe(false);
    expect(dayOver(slots, Date.parse('2027-01-05T15:30:00Z'))).toBe(true);
  });
});

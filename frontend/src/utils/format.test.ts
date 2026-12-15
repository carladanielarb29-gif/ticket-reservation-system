import { formatCountdown, formatDateTime, formatPrice, formatTime, pluralize } from './format';

// The test runner pins TZ=UTC (see vite.config.ts), so these outputs are stable.
describe('format utils', () => {
  it.each([
    [15000, '$150.00'],
    [4500, '$45.00'],
    [0, '$0.00'],
    [123456, '$1,234.56'],
  ])('formatPrice(%i) -> %s', (cents, expected) => {
    expect(formatPrice(cents)).toBe(expected);
  });

  it('formatDateTime includes weekday, date, time and zone', () => {
    expect(formatDateTime('2026-10-10T18:00:00.000Z')).toBe('Sat, Oct 10, 2026, 6:00 PM UTC');
  });

  it('formatTime shows seconds', () => {
    expect(formatTime('2026-12-14T12:10:05.000Z')).toBe('12:10:05 PM');
  });

  it.each([
    [600_000, '10:00'],
    [65_000, '1:05'],
    [59_001, '1:00'],
    [500, '0:01'],
    [0, '0:00'],
    [-5_000, '0:00'],
  ])('formatCountdown(%i) -> %s', (ms, expected) => {
    expect(formatCountdown(ms)).toBe(expected);
  });

  it('pluralize picks the right form', () => {
    expect(pluralize(1, 'ticket')).toBe('1 ticket');
    expect(pluralize(3, 'ticket')).toBe('3 tickets');
    expect(pluralize(0, 'person', 'people')).toBe('0 people');
  });
});

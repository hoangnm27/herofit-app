import { expect, it } from 'vitest';

import { dayMonth, weekdayDayMonth } from '../format';

it('formats dates as dd/mm with a Vietnamese weekday, on local time', () => {
  const d = new Date(2026, 11, 13, 6, 30);
  expect(dayMonth(d)).toBe('13/12');
  expect(weekdayDayMonth(d)).toBe('CN, 13/12');
  expect(weekdayDayMonth(new Date(2026, 11, 12))).toBe('T7, 12/12');
  expect(dayMonth(new Date(2026, 0, 5).toISOString())).toBe('05/01');
});

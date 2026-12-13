/**
 * Dates as Vietnamese readers expect them, on the phone's own clock. Intl output differs by engine
 * (Hermes on Android prints "13-12" for vi-VN, iOS prints "13/12"), so the format is built by hand.
 */
const pad = (n: number) => String(n).padStart(2, '0');
const WEEKDAYS = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];

/** "13/12" */
export function dayMonth(date: string | Date): string {
  const d = new Date(date);
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}`;
}

/** "T7, 13/12" */
export function weekdayDayMonth(date: string | Date): string {
  const d = new Date(date);
  return `${WEEKDAYS[d.getDay()]}, ${dayMonth(d)}`;
}

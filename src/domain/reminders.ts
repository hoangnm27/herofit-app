export interface Reminder {
  enabled: boolean;
  hour: number;
  minute: number;
}

export const DEFAULT_REMINDER: Reminder = { enabled: false, hour: 19, minute: 0 };

/** Plan days are 0 = Monday ... 6 = Sunday; the OS calendar trigger uses 1 = Sunday ... 7 = Saturday. */
export function osWeekday(planDay: number): number {
  return ((planDay + 1) % 7) + 1;
}

/** One weekly trigger per training day, sorted and without duplicates. */
export function reminderTriggers(schedule: number[], r: Reminder): { weekday: number; hour: number; minute: number }[] {
  if (!r.enabled) return [];
  return [...new Set(schedule)]
    .filter((d) => d >= 0 && d <= 6)
    .sort((a, b) => a - b)
    .map((d) => ({ weekday: osWeekday(d), hour: r.hour, minute: r.minute }));
}

export const fmtTime = (r: Pick<Reminder, 'hour' | 'minute'>) => `${String(r.hour).padStart(2, '0')}:${String(r.minute).padStart(2, '0')}`;

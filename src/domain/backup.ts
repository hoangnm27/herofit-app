import { z } from 'zod';

import type { Reminder } from './reminders';
import type { BodyMeasure, Plan, Prescription, Profile, WorkoutLog } from './types';

/** Everything worth keeping across a reinstall. API keys are never included: they stay in the OS keystore. */
export interface BackupData {
  profile?: Profile;
  plan?: Plan;
  overrides: Record<string, Prescription>;
  logs: WorkoutLog[];
  measures: BodyMeasure[];
  chat: { role: 'user' | 'assistant'; text: string }[];
  reminder?: Reminder;
  ai?: { provider: string; model: string };
  /** plan changes accepted from reviews (added later; older backups have none) */
  planChanges?: { at: string; key: string; prev: Prescription | null; from: Prescription; next: Prescription; reason: string }[];
}

export interface BackupFile {
  app: 'herofit';
  version: 1;
  exportedAt: string;
  data: BackupData;
}

export function makeBackup(data: BackupData, now = new Date()): BackupFile {
  return { app: 'herofit', version: 1, exportedAt: now.toISOString(), data };
}

/** Calendar day on the phone's own clock (toISOString is UTC, a day behind before 07:00 in Vietnam). */
export function localDay(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

const DAY = 86_400_000;
export const BACKUP_EVERY_DAYS = 14;
const SNOOZE_DAYS = 7;

/**
 * Data lives only on the phone, so nudge for a backup once workouts logged since the last one (or
 * since the first workout, if there was none) span two weeks. "Để sau" quiets it for a week.
 */
export function backupDue(logs: { date: string }[], lastBackupAt: string | undefined, snoozedAt: string | undefined, now = new Date()): boolean {
  const t = now.getTime();
  if (snoozedAt && t - Date.parse(snoozedAt) < SNOOZE_DAYS * DAY) return false;
  const since = lastBackupAt ? Date.parse(lastBackupAt) : undefined;
  const fresh = logs.map((l) => Date.parse(l.date)).filter((d) => since === undefined || d > since);
  if (!fresh.length) return false;
  return t - (since ?? Math.min(...fresh)) >= BACKUP_EVERY_DAYS * DAY;
}

export const backupFileName = (now = new Date()) => `herofit-backup-${localDay(now)}.json`;

// Shape checks only on what the app relies on; nested plan and profile objects come from this app's own export.
const Schema = z.object({
  app: z.literal('herofit'),
  version: z.literal(1),
  exportedAt: z.string(),
  data: z.object({
    profile: z.object({ age: z.number(), goal: z.string(), equipment: z.array(z.string()) }).passthrough().optional(),
    plan: z.object({ id: z.string(), sessions: z.array(z.object({ id: z.string() }).passthrough()).min(1), schedule: z.array(z.number()) }).passthrough().optional(),
    overrides: z.record(z.string(), z.object({ exerciseId: z.string() }).passthrough()).default({}),
    logs: z.array(z.object({ id: z.string(), sessionId: z.string(), date: z.string() }).passthrough()).default([]),
    measures: z.array(z.object({ date: z.string() }).passthrough()).default([]),
    chat: z.array(z.object({ role: z.enum(['user', 'assistant']), text: z.string() })).default([]),
    reminder: z.object({ enabled: z.boolean(), hour: z.number().int().min(0).max(23), minute: z.number().int().min(0).max(59) }).optional(),
    ai: z.object({ provider: z.string(), model: z.string() }).optional(),
    planChanges: z
      .array(
        z.object({
          at: z.string(),
          key: z.string(),
          prev: z.object({ exerciseId: z.string() }).passthrough().nullable(),
          from: z.object({ exerciseId: z.string() }).passthrough(),
          next: z.object({ exerciseId: z.string() }).passthrough(),
          reason: z.string(),
        }),
      )
      .default([]),
  }),
});

export type ParsedBackup = { ok: true; file: BackupFile } | { ok: false; reason: string };

export function parseBackup(text: string): ParsedBackup {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return { ok: false, reason: 'File không phải JSON hợp lệ.' };
  }
  if ((json as { app?: unknown })?.app !== 'herofit') return { ok: false, reason: 'Đây không phải file sao lưu của HeroFit.' };
  const r = Schema.safeParse(json);
  if (!r.success) return { ok: false, reason: 'File sao lưu bị hỏng hoặc thuộc phiên bản khác.' };
  return { ok: true, file: r.data as unknown as BackupFile };
}

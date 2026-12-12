import { localDay } from './backup';
import { EXERCISE_BY_ID } from './catalog';
import type { BodyMeasure, Muscle, Plan, WorkoutLog } from './types';

const DAY = 86_400_000;

/** Local midnight of the Monday that starts the week of `d`. */
export function mondayOf(d: Date): Date {
  const m = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  m.setDate(m.getDate() - ((m.getDay() + 6) % 7));
  return m;
}

export interface WeekTotal {
  /** local yyyy-mm-dd of the Monday */
  start: string;
  /** dd/mm of the Monday, for an axis */
  label: string;
  sessions: number;
  sets: number;
  minutes: number;
}

/** Totals for the last `weeks` calendar weeks (Monday to Sunday), oldest first, empty weeks included. */
export function weeklyTotals(logs: WorkoutLog[], weeks: number, now = new Date()): WeekTotal[] {
  const thisMonday = mondayOf(now);
  const out: WeekTotal[] = [];
  for (let i = weeks - 1; i >= 0; i--) {
    const m = new Date(thisMonday);
    m.setDate(m.getDate() - 7 * i);
    out.push({ start: localDay(m), label: `${String(m.getDate()).padStart(2, '0')}/${String(m.getMonth() + 1).padStart(2, '0')}`, sessions: 0, sets: 0, minutes: 0 });
  }
  const index = new Map(out.map((w, i) => [w.start, i]));
  for (const l of logs) {
    const i = index.get(localDay(mondayOf(new Date(l.date))));
    if (i === undefined) continue;
    out[i].sessions += 1;
    out[i].sets += l.exercises.reduce((n, e) => n + e.sets.length, 0);
    out[i].minutes += l.durationMin;
  }
  return out;
}

/**
 * Hard sets per muscle done in the current week, counted like the plan counts them: main-block
 * exercises only, primary muscles 1 set, secondary muscles half a set. When a log's session is not
 * in the plan (an older plan), every rep-based exercise counts.
 */
export function muscleSetsThisWeek(logs: WorkoutLog[], plan: Plan | undefined, now = new Date()): Partial<Record<Muscle, number>> {
  const from = mondayOf(now).getTime();
  const to = from + 7 * DAY;
  const mainBySession = mainExercises(plan);
  const out: Partial<Record<Muscle, number>> = {};
  for (const l of logs) {
    const t = new Date(l.date).getTime();
    if (t < from || t >= to) continue;
    const main = mainBySession.get(l.sessionId);
    for (const e of l.exercises) {
      const ex = EXERCISE_BY_ID[e.exerciseId];
      if (!ex || !e.sets.length) continue;
      if (main ? !main.has(e.exerciseId) : ex.mode !== 'reps') continue;
      for (const m of ex.primary) out[m] = (out[m] ?? 0) + e.sets.length;
      for (const m of ex.secondary ?? []) out[m] = (out[m] ?? 0) + e.sets.length * 0.5;
    }
  }
  return out;
}

export interface TrendPoint {
  date: string;
  value: number;
}

export interface ExerciseTrend {
  exerciseId: string;
  unit: 'rep' | 's';
  /** best set of each workout, oldest first */
  points: TrendPoint[];
}

/** Exercise ids of each session's main blocks, by session id. */
function mainExercises(plan: Plan | undefined): Map<string, Set<string>> {
  const out = new Map<string, Set<string>>();
  for (const s of plan?.sessions ?? [])
    out.set(s.id, new Set(s.blocks.filter((b) => b.kind === 'main').flatMap((b) => b.items.map((rx) => rx.exerciseId))));
  return out;
}

/**
 * Best set (most reps, or longest hold) per workout for every main exercise done in at least
 * `minWorkouts` workouts, most recently trained first. Sets marked painful are left out. Warm-up and
 * cool-down moves are skipped: their time is fixed, so they show no progress. A session the plan
 * does not know (an older plan) keeps its rep-based exercises.
 */
export function exerciseTrends(logs: WorkoutLog[], plan?: Plan, minWorkouts = 2): ExerciseTrend[] {
  const mainBySession = mainExercises(plan);
  const by = new Map<string, ExerciseTrend & { last: number }>();
  for (const l of [...logs].sort((a, b) => a.date.localeCompare(b.date))) {
    const main = mainBySession.get(l.sessionId);
    for (const e of l.exercises) {
      if (main ? !main.has(e.exerciseId) : EXERCISE_BY_ID[e.exerciseId]?.mode !== 'reps') continue;
      const ok = e.sets.filter((s) => !s.pain);
      const reps = ok.map((s) => s.reps).filter((v): v is number => typeof v === 'number');
      const secs = ok.map((s) => s.seconds).filter((v): v is number => typeof v === 'number');
      if (!reps.length && !secs.length) continue;
      const unit = reps.length ? 'rep' : 's';
      const value = Math.max(...(reps.length ? reps : secs));
      const t = by.get(e.exerciseId) ?? { exerciseId: e.exerciseId, unit, points: [], last: 0 };
      if (t.unit !== unit) continue;
      t.points.push({ date: l.date, value });
      t.last = new Date(l.date).getTime();
      by.set(e.exerciseId, t);
    }
  }
  return [...by.values()]
    .filter((t) => t.points.length >= minWorkouts)
    .sort((a, b) => b.last - a.last)
    .map(({ exerciseId, unit, points }) => ({ exerciseId, unit, points }));
}

export type MeasureKey = 'weightKg' | 'shoulderCm' | 'waistCm' | 'chestCm' | 'ratio';

/** One body measure over time, oldest first; `ratio` is shoulder / waist where both were measured together. */
export function measureSeries(measures: BodyMeasure[], key: MeasureKey): TrendPoint[] {
  const sorted = [...measures].sort((a, b) => a.date.localeCompare(b.date));
  if (key === 'ratio')
    return sorted
      .filter((m) => m.shoulderCm && m.waistCm)
      .map((m) => ({ date: m.date, value: Math.round((m.shoulderCm! / m.waistCm!) * 100) / 100 }));
  return sorted.filter((m) => typeof m[key] === 'number').map((m) => ({ date: m.date, value: m[key] as number }));
}

type MeasureField = Exclude<MeasureKey, 'ratio'>;

/** Plausible range of each measure, wide enough for children and large adults. */
export const MEASURE_LIMITS: Record<MeasureField, { min: number; max: number; label: string; unit: string }> = {
  weightKg: { min: 10, max: 300, label: 'Cân nặng', unit: 'kg' },
  shoulderCm: { min: 40, max: 200, label: 'Vòng vai', unit: 'cm' },
  waistCm: { min: 30, max: 200, label: 'Vòng eo', unit: 'cm' },
  chestCm: { min: 40, max: 200, label: 'Vòng ngực', unit: 'cm' },
};

/**
 * Reads the measurement form. Empty fields are skipped; a field that is not a number or is outside
 * its plausible range (a typo such as 72112 kg) blocks the save with a message.
 */
export function parseMeasureForm(form: Partial<Record<MeasureField, string>>): { values: Omit<BodyMeasure, 'date'>; errors: string[] } {
  const values: Omit<BodyMeasure, 'date'> = {};
  const errors: string[] = [];
  for (const key of Object.keys(MEASURE_LIMITS) as MeasureField[]) {
    const raw = (form[key] ?? '').trim();
    if (!raw) continue;
    const v = Number(raw.replace(',', '.'));
    const lim = MEASURE_LIMITS[key];
    if (!Number.isFinite(v) || v < lim.min || v > lim.max) errors.push(`${lim.label} phải từ ${lim.min} đến ${lim.max} ${lim.unit}.`);
    else values[key] = Math.round(v * 10) / 10;
  }
  return { values, errors };
}

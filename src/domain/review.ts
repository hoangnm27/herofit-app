import { z } from 'zod';

import { EXERCISE_BY_ID, EXERCISES } from './catalog';
import { isEligible, type Constraints } from './engine';
import { exerciseTrends, measureSeries, mondayOf, weeklyTotals, type MeasureKey } from './stats';
import type { BodyMeasure, Exercise, Plan, Prescription, WorkoutLog } from './types';

/**
 * Plan review: reads the training history and proposes a few changes to the plan's main exercises.
 * A change is stored as a progression override (`<sessionId>#<index>`), the same mechanism the
 * progression engine uses after each workout, so applying and undoing never rebuilds the plan.
 * Whatever proposes a change (the AI or the offline rules), validateEdit decides what is allowed.
 */

/** One main-block exercise of the plan, as the user trains it now. */
export interface Slot {
  /** override key: `<sessionId>#<index in the main block>` */
  key: string;
  /** short id shown to the AI, e.g. "2.3" = session 2, exercise 3 */
  code: string;
  sessionTitle: string;
  rx: Prescription;
  /** exercises this slot may switch to, closest difficulty first */
  options: Exercise[];
}

export type EditKind = 'swap' | 'sets' | 'reps' | 'seconds';

export interface PlanEdit {
  key: string;
  kind: EditKind;
  from: Prescription;
  to: Prescription;
  reason: string;
}

export interface Review {
  summary: string;
  edits: PlanEdit[];
  source: 'ai' | 'rules';
}

export const REVIEW_WEEKS = 8;
const MAX_EDITS = 3;
const MAX_OPTIONS = 6;

/** Main exercises of every session, with the override in force and the allowed alternatives. */
export function planSlots(plan: Plan, overrides: Record<string, Prescription>, c: Constraints): Slot[] {
  const out: Slot[] = [];
  plan.sessions.forEach((s, si) => {
    const main = s.blocks.find((b) => b.kind === 'main' && !b.circuit);
    main?.items.forEach((base, i) => {
      const key = `${s.id}#${i}`;
      const rx = overrides[key] ?? base;
      const ex = EXERCISE_BY_ID[rx.exerciseId];
      if (!ex) return;
      out.push({ key, code: `${si + 1}.${i + 1}`, sessionTitle: s.title, rx, options: swapOptions(ex, c) });
    });
  });
  return out;
}

function swapOptions(ex: Exercise, c: Constraints): Exercise[] {
  const variants = [ex.easier, ex.harder].map((id) => (id ? EXERCISE_BY_ID[id] : undefined));
  const samePattern = EXERCISES.filter((e) => e.pattern === ex.pattern).sort(
    (a, b) => Math.abs(a.difficulty - ex.difficulty) - Math.abs(b.difficulty - ex.difficulty),
  );
  const seen = new Set<string>([ex.id]);
  const out: Exercise[] = [];
  for (const e of [...variants, ...samePattern]) {
    if (!e || seen.has(e.id) || !isEligible(e, c)) continue;
    seen.add(e.id);
    out.push(e);
    if (out.length >= MAX_OPTIONS) break;
  }
  return out;
}

const fmtDate = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;

function rxText(rx: Prescription): string {
  const dose = rx.seconds !== undefined ? `${rx.seconds}s` : rx.reps ? `${rx.reps[0]}-${rx.reps[1]}` : '?';
  return `${rx.sets}x${dose}${rx.perSide ? ' per side' : ''}`;
}

function recentLogs(logs: WorkoutLog[], now: Date, days: number): WorkoutLog[] {
  const from = now.getTime() - days * 86_400_000;
  return logs.filter((l) => new Date(l.date).getTime() >= from && new Date(l.date).getTime() <= now.getTime());
}

/** Workouts in the window that trained this exercise, and how many of them had a painful set. */
function painCount(logs: WorkoutLog[], exerciseId: string): { done: number; pain: number } {
  let done = 0;
  let pain = 0;
  for (const l of logs) {
    const e = l.exercises.find((x) => x.exerciseId === exerciseId);
    if (!e?.sets.length) continue;
    done++;
    if (e.sets.some((s) => s.pain)) pain++;
  }
  return { done, pain };
}

/** Compact English summary of the last weeks, for the AI. Numbers only, no personal data. */
/** Calendar weeks (Monday to Sunday) the plan has run, this week included, at most `max`. */
export function planWeeksSoFar(plan: Plan, now: Date, max: number): number {
  const weeks = Math.round((mondayOf(now).getTime() - mondayOf(new Date(plan.createdAt)).getTime()) / (7 * 86_400_000)) + 1;
  return Math.min(max, Math.max(1, weeks));
}

export function historyDigest(
  logs: WorkoutLog[],
  plan: Plan,
  slots: Slot[],
  measures: BodyMeasure[],
  now = new Date(),
): string {
  const window = recentLogs(logs, now, REVIEW_WEEKS * 7);
  // weeks before the plan existed are not missed sessions
  const weeks = weeklyTotals(logs, planWeeksSoFar(plan, now, REVIEW_WEEKS), now);
  const trends = new Map(exerciseTrends(window, plan, 1).map((t) => [t.exerciseId, t]));
  const lines = [
    `Plan started ${fmtDate(plan.createdAt)}, ${weeks.length} week(s) ago counting this week; the current week may not be over.`,
    `Sessions per week since then (target ${plan.schedule.length}), oldest first: ${weeks.map((w) => `${w.label} ${w.sessions}`).join(', ')}.`,
  ];
  const feelings = window.map((l) => l.feeling).filter((f): f is NonNullable<typeof f> => !!f);
  if (feelings.length) lines.push(`Average session feeling (1 hard - 5 great): ${(feelings.reduce((a, b) => a + b, 0) / feelings.length).toFixed(1)}.`);
  lines.push('Main exercises now (code | exercise id | Vietnamese name | prescription | best set of recent workouts | pain reports):');
  for (const s of slots) {
    const t = trends.get(s.rx.exerciseId);
    const best = t ? t.points.slice(-5).map((p) => `${fmtDate(p.date)} ${p.value}${t.unit === 's' ? 's' : ''}`).join(', ') : 'not trained yet';
    const p = painCount(window, s.rx.exerciseId);
    lines.push(`${s.code} | ${s.rx.exerciseId} | ${EXERCISE_BY_ID[s.rx.exerciseId]?.name.vi} | ${rxText(s.rx)} | ${best} | pain in ${p.pain} of ${p.done} workouts`);
  }
  const fields: [MeasureKey, string][] = [
    ['weightKg', 'weight kg'],
    ['waistCm', 'waist cm'],
    ['shoulderCm', 'shoulder cm'],
    ['ratio', 'shoulder/waist ratio'],
  ];
  const changes = fields
    .map(([key, label]) => {
      const pts = measureSeries(measures, key).filter((p) => new Date(p.date).getTime() >= now.getTime() - REVIEW_WEEKS * 7 * 86_400_000);
      return pts.length >= 2 ? `${label} ${pts[0].value} -> ${pts[pts.length - 1].value}` : '';
    })
    .filter(Boolean);
  lines.push(changes.length ? `Body measurements in this window: ${changes.join('; ')}.` : 'Body measurements: not enough data.');
  return lines.join('\n');
}

/** The list of allowed alternatives for each slot, for the AI. */
export function optionsDigest(slots: Slot[]): string {
  return slots
    .map((s) => `${s.code}: ${s.options.length ? s.options.map((e) => `${e.id} (difficulty ${e.difficulty})`).join(', ') : 'none'}`)
    .join('\n');
}

/** A proposal as the AI returns it; nothing in it is trusted until validateEdit accepts it. */
export const RawEditSchema = z.object({
  slot: z.string(),
  kind: z.enum(['swap', 'sets', 'reps', 'seconds']),
  exerciseId: z.string().nullish(),
  sets: z.number().nullish(),
  repsLow: z.number().nullish(),
  repsHigh: z.number().nullish(),
  seconds: z.number().nullish(),
  reason: z.string().nullish(),
});
export type RawEdit = z.infer<typeof RawEditSchema>;

export const RawReviewSchema = z.object({
  summary: z.string(),
  edits: z.array(z.unknown()).default([]),
});

/** Gemini responseSchema (OpenAPI subset) for the review reply. */
export const REVIEW_JSON_SCHEMA = {
  type: 'object',
  properties: {
    summary: { type: 'string' },
    edits: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          slot: { type: 'string' },
          kind: { type: 'string', enum: ['swap', 'sets', 'reps', 'seconds'] },
          exerciseId: { type: 'string' },
          sets: { type: 'integer' },
          repsLow: { type: 'integer' },
          repsHigh: { type: 'integer' },
          seconds: { type: 'integer' },
          reason: { type: 'string' },
        },
        required: ['slot', 'kind', 'reason'],
      },
    },
  },
  required: ['summary', 'edits'],
} as const;

const int = (v: number | null | undefined) => (typeof v === 'number' && Number.isFinite(v) ? Math.round(v) : undefined);

/**
 * Turns a proposal into a safe change, or rejects it. Swaps only to the slot's listed options
 * (already filtered by age, equipment, problem areas, pregnancy and difficulty); sets, reps and
 * hold times move one small step within fixed bounds.
 */
export function validateEdit(raw: RawEdit, slots: Slot[]): PlanEdit | null {
  const slot = slots.find((s) => s.code === raw.slot.trim() || s.key === raw.slot.trim());
  if (!slot) return null;
  const from = slot.rx;
  const reason = (raw.reason ?? '').trim().slice(0, 240) || 'Coach đề xuất dựa trên lịch sử tập.';
  let to: Prescription | undefined;

  if (raw.kind === 'swap') {
    const ex = slot.options.find((e) => e.id === raw.exerciseId);
    if (!ex) return null;
    to = { ...from, exerciseId: ex.id, tempo: undefined, perSide: ex.unilateral || undefined };
    if (ex.mode === 'time') to = { ...to, reps: undefined, rir: undefined, seconds: from.seconds ?? 30 };
    else to = { ...to, seconds: undefined, reps: from.reps ?? [8, 12] };
  } else if (raw.kind === 'sets') {
    const sets = int(raw.sets);
    if (sets === undefined || sets < 1 || sets > 5 || sets === from.sets || Math.abs(sets - from.sets) > 1) return null;
    to = { ...from, sets };
  } else if (raw.kind === 'reps') {
    const lo = int(raw.repsLow);
    const hi = int(raw.repsHigh);
    if (!from.reps || lo === undefined || hi === undefined) return null;
    if (lo < 3 || hi > 30 || hi - lo < 2 || hi - lo > 8) return null;
    if (Math.abs(lo - from.reps[0]) > 4 || Math.abs(hi - from.reps[1]) > 4) return null;
    if (lo === from.reps[0] && hi === from.reps[1]) return null;
    to = { ...from, reps: [lo, hi] };
  } else {
    const seconds = int(raw.seconds);
    if (from.seconds === undefined || seconds === undefined) return null;
    if (seconds < 10 || seconds > 90 || seconds === from.seconds || Math.abs(seconds - from.seconds) > 15) return null;
    to = { ...from, seconds };
  }
  return { key: slot.key, kind: raw.kind, from, to, reason };
}

/** Validates every proposal, keeps one change per exercise and at most three in all. */
export function acceptEdits(raws: unknown[], slots: Slot[]): PlanEdit[] {
  const out: PlanEdit[] = [];
  for (const r of raws) {
    const parsed = RawEditSchema.safeParse(r);
    if (!parsed.success) continue;
    const edit = validateEdit(parsed.data, slots);
    if (!edit || out.some((e) => e.key === edit.key)) continue;
    out.push(edit);
    if (out.length >= MAX_EDITS) break;
  }
  return out;
}

/**
 * Review without AI. Proposes a change only where the data is clear: an exercise that hurt in at
 * least two of its recent workouts moves to an easier option, or loses a set when there is none.
 * Everyday progression (reps, sets, harder variants) already happens after each workout.
 */
export function rulesReview(logs: WorkoutLog[], plan: Plan, slots: Slot[], now = new Date()): Review {
  const recent = recentLogs(logs, now, 28);
  const edits: PlanEdit[] = [];
  for (const s of slots) {
    const p = painCount(recent, s.rx.exerciseId);
    if (p.pain < 2) continue;
    const ex = EXERCISE_BY_ID[s.rx.exerciseId];
    const easier = s.options.find((e) => e.id === ex?.easier) ?? s.options.find((e) => ex && e.difficulty < ex.difficulty);
    const why = `Bạn báo đau ở bài này trong ${p.pain}/${p.done} buổi 4 tuần gần đây.`;
    const edit = easier
      ? validateEdit({ slot: s.code, kind: 'swap', exerciseId: easier.id, reason: `${why} Đổi sang biến thể nhẹ hơn. Nếu vẫn đau, nghỉ bài này và hỏi bác sĩ.` }, slots)
      : s.rx.sets > 1
        ? validateEdit({ slot: s.code, kind: 'sets', sets: s.rx.sets - 1, reason: `${why} Bớt 1 hiệp và tập biên độ không đau. Nếu vẫn đau, hỏi bác sĩ.` }, slots)
        : null;
    if (edit) edits.push(edit);
    if (edits.length >= MAX_EDITS) break;
  }

  const weeks = weeklyTotals(logs, planWeeksSoFar(plan, now, 4), now);
  const done = weeks.reduce((n, w) => n + w.sessions, 0);
  const target = plan.schedule.length * weeks.length;
  const span = weeks.length === 1 ? 'Tuần này' : `${weeks.length} tuần gần đây`;
  const improving = exerciseTrends(recentLogs(logs, now, REVIEW_WEEKS * 7), plan).filter(
    (t) => t.points[t.points.length - 1].value > t.points[0].value,
  ).length;
  const parts = [`${span} bạn tập ${done}/${target} buổi theo lịch.`];
  if (improving) parts.push(`${improving} bài chính đang tiến bộ so với đầu giai đoạn.`);
  parts.push(edits.length ? 'Có vài bài nên chỉnh vì bạn báo đau nhiều lần.' : 'Chưa có bài nào cần đổi, cứ tiếp tục kế hoạch hiện tại.');
  return { summary: parts.join(' '), edits, source: 'rules' };
}

/** Human wording of a change, e.g. "Squat ly tâm -> Squat không tạ" or "3 -> 4 hiệp". */
export function describeEdit(e: PlanEdit): { title: string; change: string } {
  const name = (id: string) => EXERCISE_BY_ID[id]?.name.vi ?? id;
  const title = name(e.from.exerciseId);
  if (e.kind === 'swap') return { title, change: `Đổi sang: ${name(e.to.exerciseId)}` };
  if (e.kind === 'sets') return { title, change: `${e.from.sets} -> ${e.to.sets} hiệp` };
  if (e.kind === 'reps') return { title, change: `${e.from.reps?.join('-')} -> ${e.to.reps?.join('-')} rep` };
  return { title, change: `${e.from.seconds} -> ${e.to.seconds} giây` };
}

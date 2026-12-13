import { describe, expect, it } from 'vitest';

import { EXERCISE_BY_ID } from '../catalog';
import { deriveConstraints, generatePlan } from '../engine';
import { acceptEdits, historyDigest, planSlots, planWeeksSoFar, rulesReview, validateEdit, type Slot } from '../review';
import { evaluateScreening } from '../safety';
import type { Plan, Profile, WorkoutLog } from '../types';

const NOW = new Date('2026-12-11T00:00:00Z');
const owner: Profile = {
  age: 30,
  sex: 'male',
  experience: 'beginner',
  goal: 'vtaper',
  disciplines: ['strength', 'calisthenics'],
  equipment: ['dumbbell'],
  daysPerWeek: 4,
  minutesPerSession: 45,
  problemAreas: [],
  screening: evaluateScreening({}, NOW),
};

function setup(p: Profile = owner) {
  const r = generatePlan(p, NOW);
  if (!r.ok) throw new Error(r.reason);
  const plan: Plan = r.plan;
  const c = deriveConstraints(p);
  return { plan, c, slots: planSlots(plan, {}, c) };
}

const daysAgo = (n: number) => new Date(NOW.getTime() - n * 86_400_000).toISOString();

function logFor(plan: Plan, slot: Slot, day: number, pain: boolean, reps = 10): WorkoutLog {
  const sessionId = slot.key.split('#')[0];
  return {
    id: `l${day}`,
    sessionId,
    date: daysAgo(day),
    durationMin: 40,
    exercises: [{ exerciseId: slot.rx.exerciseId, sets: [{ reps, pain }, { reps, pain: false }] }],
  };
}

describe('plan slots', () => {
  it('lists every main exercise with alternatives that fit the profile', () => {
    const { plan, c, slots } = setup();
    expect(slots.length).toBeGreaterThan(plan.sessions.length);
    for (const s of slots) {
      expect(s.code).toMatch(/^\d+\.\d+$/);
      expect(s.options.map((e) => e.id)).not.toContain(s.rx.exerciseId);
      for (const e of s.options) {
        expect(e.requires.every((r) => c.equipment.has(r))).toBe(true);
        expect(e.difficulty).toBeLessThanOrEqual(c.maxDifficulty);
      }
    }
  });

  it('keeps away from a problem area in the alternatives', () => {
    const { slots } = setup({ ...owner, problemAreas: ['shoulder'] });
    for (const s of slots) for (const e of s.options) expect(e.stresses).not.toContain('shoulder');
  });

  it('uses the override in force, not the plan as first written', () => {
    const { plan, c, slots } = setup();
    const s = slots.find((x) => x.rx.reps)!;
    const overridden = planSlots(plan, { [s.key]: { ...s.rx, sets: 4 } }, c).find((x) => x.key === s.key)!;
    expect(overridden.rx.sets).toBe(4);
  });
});

describe('validating proposals', () => {
  const { slots } = setup();
  const swappable = slots.find((s) => s.options.length)!;
  const reps = slots.find((s) => s.rx.reps)!;

  it('accepts a swap only to a listed option and keeps the dose sensible', () => {
    const to = swappable.options[0];
    const e = validateEdit({ slot: swappable.code, kind: 'swap', exerciseId: to.id, reason: 'x' }, slots)!;
    expect(e.to.exerciseId).toBe(to.id);
    if (to.mode === 'time') expect(e.to.seconds).toBeGreaterThan(0);
    else expect(e.to.reps).toBeTruthy();
    expect(validateEdit({ slot: swappable.code, kind: 'swap', exerciseId: 'barbell_back_squat', reason: 'x' }, slots)).toBeNull();
  });

  it('rejects an unknown slot and unsafe jumps in sets, reps or time', () => {
    expect(validateEdit({ slot: '9.9', kind: 'sets', sets: 3 }, slots)).toBeNull();
    expect(validateEdit({ slot: reps.code, kind: 'sets', sets: reps.rx.sets + 2 }, slots)).toBeNull();
    expect(validateEdit({ slot: reps.code, kind: 'sets', sets: 9 }, slots)).toBeNull();
    expect(validateEdit({ slot: reps.code, kind: 'reps', repsLow: 20, repsHigh: 50 }, slots)).toBeNull();
    expect(validateEdit({ slot: reps.code, kind: 'seconds', seconds: 30 }, slots)).toBeNull();
    const ok = validateEdit({ slot: reps.code, kind: 'sets', sets: reps.rx.sets + 1 }, slots);
    expect(ok?.to.sets).toBe(reps.rx.sets + 1);
  });

  it('keeps one change per exercise, at most three, and ignores malformed items', () => {
    const raws = [
      { slot: reps.code, kind: 'sets', sets: reps.rx.sets + 1, reason: 'a' },
      { slot: reps.code, kind: 'sets', sets: reps.rx.sets - 1, reason: 'b' },
      { nonsense: true },
      ...slots.map((s) => ({ slot: s.code, kind: 'sets', sets: s.rx.sets + 1, reason: 'c' })),
    ];
    const edits = acceptEdits(raws, slots);
    expect(edits.length).toBe(3);
    expect(new Set(edits.map((e) => e.key)).size).toBe(3);
    expect(edits[0].reason).toBe('a');
  });
});

describe('offline review', () => {
  it('moves an exercise that hurt twice in four weeks to an easier option', () => {
    const { plan, slots } = setup();
    const s = slots.find((x) => {
      const ex = EXERCISE_BY_ID[x.rx.exerciseId];
      return x.options.some((o) => o.id === ex.easier || o.difficulty < ex.difficulty);
    })!;
    const logs = [logFor(plan, s, 20, false), logFor(plan, s, 10, true), logFor(plan, s, 3, true)];
    const r = rulesReview(logs, plan, slots, NOW);
    expect(r.source).toBe('rules');
    expect(r.edits).toHaveLength(1);
    expect(r.edits[0].kind).toBe('swap');
    expect(EXERCISE_BY_ID[r.edits[0].to.exerciseId].difficulty).toBeLessThanOrEqual(EXERCISE_BY_ID[s.rx.exerciseId].difficulty);
    expect(r.edits[0].reason).toContain('2/3');
  });

  it('proposes nothing when training is going well', () => {
    const { plan, slots } = setup();
    const s = slots[0];
    const logs = [logFor(plan, s, 14, false, 8), logFor(plan, s, 7, false, 10), logFor(plan, s, 2, false, 12)];
    const r = rulesReview(logs, plan, slots, NOW);
    expect(r.edits).toEqual([]);
    expect(r.summary).toContain('1 bài chính đang tiến bộ');
  });

  it('ignores pain older than four weeks', () => {
    const { plan, slots } = setup();
    const s = slots[0];
    const logs = [logFor(plan, s, 40, true), logFor(plan, s, 35, true), logFor(plan, s, 2, false)];
    expect(rulesReview(logs, plan, slots, NOW).edits).toEqual([]);
  });
});

describe('history digest for the AI', () => {
  it('lists slots with best sets and pain counts, and holds no free text from the user', () => {
    const { plan, slots } = setup();
    const s = slots[0];
    const logs = [logFor(plan, s, 10, true), logFor(plan, s, 3, false, 12)];
    const d = historyDigest(logs, plan, slots, [{ date: daysAgo(30), waistCm: 84 }, { date: daysAgo(2), waistCm: 82 }], NOW);
    expect(d).toContain(`${s.code} | ${s.rx.exerciseId} | ${EXERCISE_BY_ID[s.rx.exerciseId].name.vi}`);
    expect(d).toContain('pain in 1 of 2 workouts');
    expect(d).toContain('waist cm 84 -> 82');
    expect(d.split('\n').length).toBeLessThan(slots.length + 8);
  });
});

describe('planWeeksSoFar', () => {
  it('counts calendar weeks since the plan started, this week included', () => {
    const { plan } = setup();
    const at = (d: string) => ({ ...plan, createdAt: new Date(d).toISOString() });
    // 2026-12-11 is a Friday
    expect(planWeeksSoFar(at('2026-12-09T08:00:00'), new Date('2026-12-11T20:00:00'), 8)).toBe(1);
    expect(planWeeksSoFar(at('2026-12-06T08:00:00'), new Date('2026-12-11T20:00:00'), 8)).toBe(2);
    expect(planWeeksSoFar(at('2026-06-01T08:00:00'), new Date('2026-12-11T20:00:00'), 8)).toBe(8);
  });

  it('judges a new plan on its own weeks only', () => {
    const { plan, slots } = setup();
    const fresh = { ...plan, createdAt: new Date('2026-12-09T08:00:00').toISOString() };
    const r = rulesReview([], fresh, slots, new Date('2026-12-11T20:00:00'));
    expect(r.summary.startsWith(`Tuần này bạn tập 0/${plan.schedule.length} buổi`)).toBe(true);
  });
});

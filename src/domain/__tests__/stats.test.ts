import { describe, expect, it } from 'vitest';

import { getExercise } from '../catalog';
import { generatePlan } from '../engine';
import { evaluateScreening } from '../safety';
import { exerciseTrends, measureSeries, mondayOf, muscleSetsThisWeek, parseMeasureForm, weeklyTotals } from '../stats';
import type { Plan, Profile, WorkoutLog } from '../types';

const NOW = new Date(2026, 11, 12, 15, 0); // Saturday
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
const plan = (): Plan => {
  const r = generatePlan(owner, NOW);
  if (!r.ok) throw new Error('no plan');
  return r.plan;
};
const log = (date: Date, sessionId: string, exercises: WorkoutLog['exercises'], durationMin = 40): WorkoutLog => ({
  id: `w-${date.getTime()}`,
  sessionId,
  date: date.toISOString(),
  durationMin,
  exercises,
});
const sets = (...reps: number[]) => reps.map((r) => ({ reps: r, rir: 2 }));

describe('progress stats', () => {
  it('starts the week on Monday, local time', () => {
    expect(mondayOf(NOW)).toEqual(new Date(2026, 11, 7));
    expect(mondayOf(new Date(2026, 11, 7, 0, 5))).toEqual(new Date(2026, 11, 7));
    expect(mondayOf(new Date(2026, 11, 13, 23, 59))).toEqual(new Date(2026, 11, 7));
  });

  it('totals each of the last weeks, oldest first, keeping empty weeks', () => {
    const logs = [
      log(new Date(2026, 11, 8, 19), 's1', [{ exerciseId: 'goblet_squat', sets: sets(10, 10) }], 35),
      log(new Date(2026, 11, 10, 19), 's2', [{ exerciseId: 'goblet_squat', sets: sets(12) }], 30),
      log(new Date(2026, 10, 24, 19), 's1', [], 20),
      log(new Date(2026, 8, 1), 's1', [], 20), // older than the window
    ];
    const w = weeklyTotals(logs, 4, NOW);
    expect(w.map((x) => x.start)).toEqual(['2026-11-16', '2026-11-23', '2026-11-30', '2026-12-07']);
    expect(w.map((x) => x.label)).toEqual(['16/11', '23/11', '30/11', '07/12']);
    expect(w.map((x) => x.sessions)).toEqual([0, 1, 0, 2]);
    expect(w[3].sets).toBe(3);
    expect(w[3].minutes).toBe(65);
  });

  it('counts this week’s main-block sets per muscle the way the plan does', () => {
    const p = plan();
    const s = p.sessions[0];
    const main = s.blocks.find((b) => b.kind === 'main')!.items[0].exerciseId;
    const warm = s.blocks.find((b) => b.kind === 'warmup')!.items[0].exerciseId;
    const ex = getExercise(main);
    const logs = [
      log(new Date(2026, 11, 8), s.id, [
        { exerciseId: main, sets: sets(10, 10, 10) },
        { exerciseId: warm, sets: [{ seconds: 45 }] },
      ]),
      log(new Date(2026, 11, 1), s.id, [{ exerciseId: main, sets: sets(10, 10, 10) }]), // last week
    ];
    const m = muscleSetsThisWeek(logs, p, NOW);
    for (const pm of ex.primary) expect(m[pm]).toBe(3 + (ex.secondary?.includes(pm) ? 1.5 : 0));
    for (const sm of ex.secondary ?? []) if (!ex.primary.includes(sm)) expect(m[sm]).toBe(1.5);
    for (const wm of getExercise(warm).primary) if (!ex.primary.includes(wm) && !ex.secondary?.includes(wm)) expect(m[wm]).toBeUndefined();
  });

  it('falls back to rep-based exercises for a session that is not in the plan', () => {
    const m = muscleSetsThisWeek([log(new Date(2026, 11, 9), 'old-plan#0', [{ exerciseId: 'goblet_squat', sets: sets(10, 10) }])], plan(), NOW);
    for (const pm of getExercise('goblet_squat').primary) expect(m[pm]).toBeGreaterThanOrEqual(2);
  });

  it('tracks the best painless set per workout for exercises done at least twice', () => {
    const logs = [
      log(new Date(2026, 11, 3), 's', [
        { exerciseId: 'goblet_squat', sets: sets(8, 9) },
        { exerciseId: 'plank', sets: [{ seconds: 30 }, { seconds: 40 }] },
      ]),
      log(new Date(2026, 11, 1), 's', [{ exerciseId: 'goblet_squat', sets: sets(7) }, { exerciseId: 'plank', sets: [{ seconds: 25 }] }]),
      log(new Date(2026, 11, 5), 's', [{ exerciseId: 'goblet_squat', sets: [{ reps: 15, pain: true }, { reps: 10 }] }]),
      log(new Date(2026, 11, 6), 's', [{ exerciseId: 'db_lateral_raise', sets: sets(12) }]),
    ];
    // sessions unknown to any plan: rep-based exercises only
    const t = exerciseTrends(logs);
    expect(t.map((x) => x.exerciseId)).toEqual(['goblet_squat']);
    expect(t[0]).toMatchObject({ unit: 'rep', points: [{ value: 7 }, { value: 9 }, { value: 10 }] });
  });

  it('follows main exercises, timed ones included, and skips warm-up moves', () => {
    const p = plan();
    const s = p.sessions[0];
    const main = s.blocks.find((b) => b.kind === 'main')!.items[0].exerciseId;
    const warm = s.blocks.find((b) => b.kind === 'warmup')!.items[0].exerciseId;
    const logs = [new Date(2026, 11, 1), new Date(2026, 11, 4)].map((d, i) =>
      log(d, s.id, [
        { exerciseId: warm, sets: [{ seconds: 45 }] },
        { exerciseId: main, sets: sets(8 + i) },
      ]),
    );
    const t = exerciseTrends(logs, p);
    expect(t.map((x) => x.exerciseId)).toEqual([main]);
    expect(t[0].points.map((x) => x.value)).toEqual([8, 9]);
  });

  it('builds measure series in date order and the shoulder to waist ratio', () => {
    const ms = [
      { date: '2026-12-10T01:00:00Z', weightKg: 70, shoulderCm: 115, waistCm: 80 },
      { date: '2026-11-26T01:00:00Z', weightKg: 71, shoulderCm: 112, waistCm: 82 },
      { date: '2026-12-01T01:00:00Z', weightKg: 70.5 },
    ];
    expect(measureSeries(ms, 'weightKg').map((p) => p.value)).toEqual([71, 70.5, 70]);
    expect(measureSeries(ms, 'ratio').map((p) => p.value)).toEqual([1.37, 1.44]);
    expect(measureSeries(ms, 'chestCm')).toEqual([]);
  });
});

describe('measurement form', () => {
  it('keeps plausible values, rounds to one decimal, skips empty fields', () => {
    expect(parseMeasureForm({ weightKg: '71,55', waistCm: ' 83 ', chestCm: '' })).toEqual({ values: { weightKg: 71.6, waistCm: 83 }, errors: [] });
  });
  it('blocks typos and non-numbers with a message per field', () => {
    const r = parseMeasureForm({ weightKg: '72112', shoulderCm: 'abc', waistCm: '8496', chestCm: '96' });
    expect(r.errors).toEqual(['Cân nặng phải từ 10 đến 300 kg.', 'Vòng vai phải từ 40 đến 200 cm.', 'Vòng eo phải từ 30 đến 200 cm.']);
    expect(r.values).toEqual({ chestCm: 96 });
  });
  it('accepts a child\u2019s measurements', () => {
    expect(parseMeasureForm({ weightKg: '25', waistCm: '52', chestCm: '58' }).errors).toEqual([]);
  });
});

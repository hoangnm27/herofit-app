import { describe, expect, it } from 'vitest';

import { getExercise } from '../catalog';
import { generatePlan } from '../engine';
import { evaluateScreening } from '../safety';
import type { Profile } from '../types';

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

describe('two-sided exercises', () => {
  it.each(['open_book', 'worlds_greatest_stretch', 'supine_twist', 'low_lunge_stretch', 'pallof_press'])(
    '%s is trained on each side',
    (id) => {
      expect(getExercise(id).unilateral).toBe(true);
    },
  );

  it('gives the open book a turn on each side in the warm-up', () => {
    const r = generatePlan(owner, NOW);
    if (!r.ok) throw new Error('no plan');
    const rx = r.plan.sessions.flatMap((s) => s.blocks.flatMap((b) => b.items)).filter((x) => x.exerciseId === 'open_book');
    expect(rx.length).toBeGreaterThan(0);
    expect(rx.every((x) => x.perSide)).toBe(true);
  });
});

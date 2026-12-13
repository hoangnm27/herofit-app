import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

import { EXERCISES, EXERCISE_BY_ID } from '@/domain/catalog';
import { FIGURES } from '../figure/animations';
import { blend, loopSeconds, poseAt, solve, STAGE } from '../figure/skeleton';

const dist = (a: [number, number], b: [number, number]) => Math.hypot(a[0] - b[0], a[1] - b[1]);

describe('exercise figures', () => {
  it('cover every exercise that has no video or photo, and only real exercises', () => {
    const missing = EXERCISES.filter((e) => !e.media?.length).map((e) => e.id);
    for (const id of missing) expect(FIGURES[id], id).toBeTruthy();
    for (const id of Object.keys(FIGURES)) expect(EXERCISE_BY_ID[id], id).toBeTruthy();
  });

  it('have two bundled 3D clips for every figure', () => {
    const list = readFileSync('src/ui/figure/videos3d.ts', 'utf8');
    for (const id of Object.keys(FIGURES)) {
      for (const f of [id, `${id}_side`]) {
        expect(existsSync(`assets/figures3d/${f}.mp4`), f).toBe(true);
        expect(list.includes(`require('../../../assets/figures3d/${f}.mp4')`), f).toBe(true);
      }
    }
  });

  it('never push a body part through the floor and keep bones their length', () => {
    for (const [id, a] of Object.entries(FIGURES)) {
      const total = loopSeconds(a.frames);
      expect(total, id).toBeGreaterThan(0.5);
      for (let i = 0; i < 60; i++) {
        const pose = poseAt(a.frames, (total * i) / 60);
        const p = solve(pose, a.view);
        for (const [k, v] of Object.entries(p)) if (v && k !== 'band') expect(v[1], `${id} ${k} at step ${i}`).toBeLessThan(STAGE.floor + 3);
        if (!pose.len?.thighN && pose.len?.thighN !== 0) expect(dist(p.hipN, p.kneeN), id).toBeCloseTo(20, 5);
        if (pose.len?.upperArmN === undefined) expect(dist(p.shoulderN, p.elbowN), id).toBeCloseTo(14, 5);
      }
    }
  });

  it('keeps a planted hand still while the body moves (pike push-up)', () => {
    const a = FIGURES.pike_pushup;
    const total = loopSeconds(a.frames);
    const hands = Array.from({ length: 20 }, (_, i) => solve(poseAt(a.frames, (total * i) / 20), a.view).handN);
    for (const h of hands) expect(dist(h, hands[0])).toBeLessThan(2.5);
  });

  it('turns limbs the short way round', () => {
    const a = FIGURES.dead_hang.frames[0].pose;
    const b = { ...a, armN: [-179, -179] as [number, number] };
    const mid = blend({ ...a, armN: [179, 179] }, b, 0.5);
    expect(Math.abs(Math.abs(mid.armN[0]) - 180)).toBeLessThan(0.01);
  });
});

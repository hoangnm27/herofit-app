import { describe, expect, it } from 'vitest';

import { EXERCISES, EXERCISE_BY_ID, getExercise } from '../catalog';
import { deriveConstraints, generatePlan, suggestEquipment } from '../engine';
import { missingFields, parseIntentOffline, ProfileDraftSchema } from '../intent';
import { loggedSets, logFromActive } from '../active';
import { osWeekday, reminderTriggers } from '../reminders';
import { backupDue, backupFileName, makeBackup, parseBackup } from '../backup';
import { suggestNext } from '../progression';
import { evaluateScreening } from '../safety';
import type { Plan, Profile } from '../types';

const NOW = new Date('2026-12-11T00:00:00Z');
const clear = evaluateScreening({}, NOW);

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
  screening: clear,
};

const planOf = (p: Profile): Plan => {
  const r = generatePlan(p, NOW);
  if (!r.ok) throw new Error(r.reason);
  return r.plan;
};
const allMainIds = (plan: Plan) =>
  plan.sessions.flatMap((s) => s.blocks.flatMap((b) => b.items.map((i) => i.exerciseId)));

describe('catalog integrity', () => {
  it('has unique ids and valid easier/harder links', () => {
    expect(new Set(EXERCISES.map((e) => e.id)).size).toBe(EXERCISES.length);
    for (const e of EXERCISES) {
      if (e.easier) expect(EXERCISE_BY_ID[e.easier], `${e.id}.easier`).toBeDefined();
      if (e.harder) expect(EXERCISE_BY_ID[e.harder], `${e.id}.harder`).toBeDefined();
      expect(e.cues.length, `${e.id} cues`).toBeGreaterThan(0);
    }
  });
  it('credits every media item with a licence', () => {
    for (const e of EXERCISES)
      for (const m of e.media ?? []) {
        expect(m.credit.license).toMatch(/CC|Public domain/);
        expect(m.uri).toMatch(/^https:\/\//);
      }
  });
});

describe('the owner case: V-shape, one single dumbbell, beginner, 4 x 45 min', () => {
  const plan = planOf(owner);

  it('builds 4 sessions that fit in 45 minutes', () => {
    expect(plan.sessions).toHaveLength(4);
    for (const s of plan.sessions) expect(s.estMinutes).toBeLessThanOrEqual(45);
  });
  it('never needs equipment the user does not own', () => {
    for (const id of allMainIds(plan)) {
      const req = getExercise(id).requires;
      expect(req.every((r) => r === 'dumbbell'), `${id} requires ${req}`).toBe(true);
    }
  });
  it('trains lats and side delts every week with enough volume for a V-taper', () => {
    expect(plan.weeklySets.lats ?? 0).toBeGreaterThanOrEqual(8);
    expect(plan.weeklySets.side_delts ?? 0).toBeGreaterThanOrEqual(6);
  });
  it('keeps beginner work at difficulty 2 or below and 3 reps in reserve', () => {
    for (const s of plan.sessions)
      for (const b of s.blocks)
        for (const rx of b.items) {
          expect(getExercise(rx.exerciseId).difficulty).toBeLessThanOrEqual(2);
          if (b.kind === 'main' && rx.rir !== undefined) expect(rx.rir).toBe(3);
        }
  });
  it('suggests a pull-up bar and band because lats lack a vertical pull', () => {
    const items = suggestEquipment(owner).map((x) => x.item);
    expect(items).toContain('pullup_bar');
    expect(items).toContain('band');
  });
});

describe('safety rules', () => {
  it('refuses to plan when screening says stop', () => {
    const r = generatePlan({ ...owner, screening: evaluateScreening({ chest_pain: true }, NOW) }, NOW);
    expect(r.ok).toBe(false);
  });
  it('caution removes high-impact moves and caps difficulty', () => {
    const p: Profile = { ...owner, goal: 'fat_loss', experience: 'advanced', disciplines: ['hiit', 'strength'], screening: evaluateScreening({ heart: true }, NOW) };
    for (const id of allMainIds(planOf(p))) {
      const e = getExercise(id);
      expect(e.impact).not.toBe('high');
      expect(e.difficulty).toBeLessThanOrEqual(2);
    }
  });
  it('excludes moves that load a painful area', () => {
    const p: Profile = { ...owner, problemAreas: ['shoulder', 'knee'] };
    for (const id of allMainIds(planOf(p))) {
      const e = getExercise(id);
      expect(e.stresses).not.toContain('shoulder');
      expect(e.stresses).not.toContain('knee');
    }
  });
  it('pregnancy excludes supine and high-impact moves', () => {
    const p: Profile = { ...owner, sex: 'female', goal: 'general_fitness', pregnant: true };
    for (const id of allMainIds(planOf(p))) {
      expect(getExercise(id).supine ?? false).toBe(false);
      expect(getExercise(id).impact).not.toBe('high');
    }
  });
  it('pregnancy leaves out belly-down moves in every block, even with no equipment', () => {
    const p: Profile = { ...owner, sex: 'female', goal: 'fat_loss', equipment: [], pregnant: true };
    const ids = planOf(p).sessions.flatMap((s) => s.blocks.flatMap((b) => b.items.map((i) => i.exerciseId)));
    expect(ids.length).toBeGreaterThan(0);
    for (const id of ids) expect(getExercise(id).prone ?? false).toBe(false);
    expect(planOf({ ...p, pregnant: false }).sessions.some((s) => s.blocks.some((b) => b.items.some((i) => getExercise(i.exerciseId).prone)))).toBe(true);
  });
  it('children get age-appropriate play, no external load, and an honest height note', () => {
    const p: Profile = { ...owner, age: 8, goal: 'kids_development', equipment: ['dumbbell', 'pullup_bar'], daysPerWeek: 3, minutesPerSession: 30 };
    const plan = planOf(p);
    for (const id of allMainIds(plan)) {
      const e = getExercise(id);
      expect(e.minAge).toBeLessThanOrEqual(8);
      expect(e.requires).not.toContain('dumbbell');
    }
    expect(plan.safetyNotes.join(' ')).toMatch(/chiều cao/);
  });
  it('under-5s get no plan', () => {
    expect(generatePlan({ ...owner, age: 4 }, NOW).ok).toBe(false);
  });
  it('older adults get balance work', () => {
    const plan = planOf({ ...owner, age: 70, goal: 'healthy_aging', equipment: ['bench'] });
    expect(allMainIds(plan).some((id) => getExercise(id).pattern === 'balance')).toBe(true);
  });
});

describe('other families and budgets', () => {
  it('yoga-only users get yoga sessions', () => {
    const plan = planOf({ ...owner, goal: 'flexibility', disciplines: ['yoga'], equipment: ['mat'], daysPerWeek: 3 });
    const patterns = new Set(allMainIds(plan).map((id) => getExercise(id).pattern));
    expect(patterns.has('yoga_pose')).toBe(true);
  });
  it('a pull-up bar puts a real vertical pull into the plan', () => {
    const plan = planOf({ ...owner, experience: 'intermediate', equipment: ['dumbbell', 'pullup_bar'] });
    expect(allMainIds(plan).some((id) => ['negative_pullup', 'chinup', 'pullup', 'dead_hang'].includes(id))).toBe(true);
  });
  it('honours a short 20-minute budget', () => {
    const plan = planOf({ ...owner, minutesPerSession: 20, daysPerWeek: 3 });
    for (const s of plan.sessions) expect(s.estMinutes).toBeLessThanOrEqual(24);
  });
  it('caps training days at 6 so one rest day remains', () => {
    expect(planOf({ ...owner, daysPerWeek: 7 }).sessions.length).toBeLessThanOrEqual(6);
  });
});

describe('offline intent parser', () => {
  it("reads the owner's own message", () => {
    const d = parseIntentOffline(
      'Tôi muốn build body hero hình chữ V tại nhà, dụng cụ hiện tại chỉ có 1 dumbell tạ tay, 1 chiếc chứ không phải 1 cặp nhé. Tập 4 buổi/tuần, mỗi buổi 45 phút, nam 30 tuổi, mới tập.',
    );
    expect(d.goal).toBe('vtaper');
    expect(d.equipment).toEqual(['dumbbell']);
    expect(d.daysPerWeek).toBe(4);
    expect(d.minutesPerSession).toBe(45);
    expect(d.age).toBe(30);
    expect(d.sex).toBe('male');
    expect(d.experience).toBe('beginner');
    expect(missingFields(d)).toEqual([]);
    expect(ProfileDraftSchema.safeParse(d).success).toBe(true);
  });
  it('detects pain areas and pregnancy', () => {
    const d = parseIntentOffline('Mình là nữ đang mang thai, hay đau lưng và đau cổ tay, muốn tập yoga');
    expect(d.pregnant).toBe(true);
    expect(d.problemAreas).toEqual(expect.arrayContaining(['lower_back', 'wrist']));
    expect(d.problemAreas).not.toContain('neck');
    expect(d.disciplines).toContain('yoga');
  });
  it('reads a kids request', () => {
    const d = parseIntentOffline('Con tôi 9 tuổi, muốn tăng chiều cao');
    expect(d.goal).toBe('kids_development');
    expect(d.age).toBe(9);
  });
});

describe('progression with one fixed dumbbell', () => {
  const c = deriveConstraints(owner);
  const rx = { exerciseId: 'db_lateral_raise', sets: 3, reps: [12, 20] as [number, number], rir: 3, restSec: 60 };

  it('adds reps when every set hits the top with reserve', () => {
    const s = suggestNext(rx, { exerciseId: rx.exerciseId, sets: [{ reps: 20, rir: 3 }, { reps: 20, rir: 3 }, { reps: 20, rir: 3 }] }, c);
    expect(s.action).toBe('add_reps');
    expect(s.next.reps).toEqual([14, 22]);
  });
  it('holds when sets fall short', () => {
    const s = suggestNext(rx, { exerciseId: rx.exerciseId, sets: [{ reps: 20 }, { reps: 16 }, { reps: 14 }] }, c);
    expect(s.action).toBe('hold');
  });
  it('slows the tempo after the rep cap and the set cap', () => {
    const top = { ...rx, sets: 4, reps: [18, 25] as [number, number] };
    const s = suggestNext(top, { exerciseId: rx.exerciseId, sets: Array(4).fill({ reps: 25, rir: 3 }) }, c);
    expect(s.action).toBe('slow_tempo');
  });
  it('regresses to the easier variant on pain', () => {
    const push = { exerciseId: 'pushup', sets: 3, reps: [8, 15] as [number, number], rir: 3, restSec: 90 };
    const s = suggestNext(push, { exerciseId: 'pushup', sets: [{ reps: 8, pain: true }] }, deriveConstraints({ ...owner, experience: 'intermediate' }));
    expect(s.action).toBe('easier_variant');
    expect(s.next.exerciseId).toBe('knee_pushup');
  });
});

describe('interrupted workout', () => {
  const a = {
    planId: 'p1',
    sessionIndex: 0,
    sessionId: 'p1-s0',
    step: 7,
    logs: { db_pullover: [{ reps: 12, rir: 3 }, { reps: 11, rir: 2 }], db_row: [{ reps: 10 }] },
    elapsedMs: 14 * 60000 + 20000,
    updatedAt: '2026-12-12T03:00:00.000Z',
  };
  it('counts logged sets', () => {
    expect(loggedSets(a)).toBe(3);
  });
  it('turns saved progress into a workout log without the gap', () => {
    const log = logFromActive(a, new Date('2026-12-12T09:00:00.000Z'));
    expect(log.sessionId).toBe('p1-s0');
    expect(log.durationMin).toBe(14);
    expect(log.exercises).toEqual([
      { exerciseId: 'db_pullover', sets: [{ reps: 12, rir: 3 }, { reps: 11, rir: 2 }] },
      { exerciseId: 'db_row', sets: [{ reps: 10 }] },
    ]);
  });
});

describe('training reminders', () => {
  it('maps plan days (Mon = 0) to OS weekdays (Sun = 1)', () => {
    expect([0, 1, 2, 3, 4, 5, 6].map(osWeekday)).toEqual([2, 3, 4, 5, 6, 7, 1]);
  });
  it('schedules one trigger per training day only when enabled', () => {
    expect(reminderTriggers([0, 1, 3, 4], { enabled: false, hour: 19, minute: 0 })).toEqual([]);
    expect(reminderTriggers([4, 0, 0, 6], { enabled: true, hour: 6, minute: 30 })).toEqual([
      { weekday: 2, hour: 6, minute: 30 },
      { weekday: 6, hour: 6, minute: 30 },
      { weekday: 1, hour: 6, minute: 30 },
    ]);
  });
});

describe('backup file', () => {
  const plan = planOf(owner);
  const data = {
    profile: owner,
    plan,
    overrides: {},
    logs: [{ id: 'w-1', sessionId: plan.sessions[0].id, date: '2026-12-11T10:00:00.000Z', durationMin: 40, exercises: [] }],
    measures: [{ date: '2026-12-11', weightKg: 70 }],
    chat: [{ role: 'user' as const, text: 'xin chào' }],
    reminder: { enabled: true, hour: 19, minute: 0 },
    ai: { provider: 'groq', model: 'qwen/qwen3.8-27b' },
  };
  it('round-trips through JSON without any API key', () => {
    const text = JSON.stringify(makeBackup(data, NOW));
    expect(text).not.toMatch(/gsk_|AIza|AQ\./);
    const r = parseBackup(text);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.file.data.plan?.id).toBe(plan.id);
      expect(r.file.data.logs).toHaveLength(1);
      expect(r.file.data.reminder).toEqual({ enabled: true, hour: 19, minute: 0 });
    }
  });
  it('rejects other files with a clear reason', () => {
    expect(parseBackup('not json')).toEqual({ ok: false, reason: 'File không phải JSON hợp lệ.' });
    expect(parseBackup('{"app":"other"}').ok).toBe(false);
    expect(parseBackup(JSON.stringify({ app: 'herofit', version: 1, exportedAt: 'x', data: { logs: 'bad' } })).ok).toBe(false);
  });
  it('names the file by the phone\'s own calendar day, not the UTC day', () => {
    expect(backupFileName(new Date(2026, 11, 12, 5, 30))).toBe('herofit-backup-2026-12-12.json');
    expect(backupFileName(new Date(2026, 11, 11, 23, 59))).toBe('herofit-backup-2026-12-11.json');
  });
});

describe('backupDue', () => {
  const now = new Date('2026-12-30T12:00:00Z');
  const log = (d: string) => ({ date: `${d}T08:00:00Z` });
  it('waits until unsaved workouts span two weeks', () => {
    expect(backupDue([], undefined, undefined, now)).toBe(false);
    expect(backupDue([log('2026-12-20')], undefined, undefined, now)).toBe(false);
    expect(backupDue([log('2026-12-10'), log('2026-12-28')], undefined, undefined, now)).toBe(true);
  });
  it('counts from the last backup and only when something new was logged', () => {
    expect(backupDue([log('2026-12-10')], '2026-12-11T00:00:00Z', undefined, now)).toBe(false);
    expect(backupDue([log('2026-12-10'), log('2026-12-12')], '2026-12-11T00:00:00Z', undefined, now)).toBe(true);
  });
  it('stays quiet for a week after "Để sau"', () => {
    const logs = [log('2026-12-01')];
    expect(backupDue(logs, undefined, '2026-12-27T00:00:00Z', now)).toBe(false);
    expect(backupDue(logs, undefined, '2026-12-20T00:00:00Z', now)).toBe(true);
  });
});

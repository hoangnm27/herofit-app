import { EXERCISES, getExercise } from './catalog';
import { screeningAdvice } from './safety';
import type {
  Block,
  Equipment,
  Exercise,
  Muscle,
  Pattern,
  Plan,
  Prescription,
  Profile,
  Session,
} from './types';

// Deterministic plan engine. The AI never picks exercises; it only fills the Profile.
// Rules and their sources:
// - Weekly volume of about 10-20 hard sets per muscle for hypertrophy, fewer for beginners
//   (Schoenfeld, Ogborn & Krieger 2017, J Sports Sci; ACSM Position Stand 2009 / Guidelines 11th ed).
// - Hypertrophy works across a wide load range when sets end near failure, so light single-dumbbell
//   work with higher reps is valid (Schoenfeld et al. 2017 meta-analysis on low vs high load).
// - Proximity to failure expressed as reps in reserve, RIR 1-3 (Helms et al. 2016).
// - Youth: supervised, technique first, no maximal lifts (NSCA Youth Resistance Training Position
//   Statement, Faigenbaum et al. 2009; WHO 2020: 60 min/day moderate-to-vigorous activity for 5-17 y).
// - Older adults: balance and multicomponent training 3+ days/week (WHO 2020 guidelines).
// - Pregnancy: avoid lying on the back for long periods after the first trimester and avoid
//   high-impact or fall-risk work; get clearance (ACOG Committee Opinion 804, 2020).

export const PLAN_SOURCES = [
  'WHO Guidelines on Physical Activity and Sedentary Behaviour (2020)',
  "ACSM's Guidelines for Exercise Testing and Prescription, 11th ed. (2021)",
  'ACSM Position Stand: Progression Models in Resistance Training (2009)',
  'NSCA: Youth Resistance Training Position Statement (Faigenbaum et al., 2009)',
  'Schoenfeld, Ogborn & Krieger (2017): dose-response of weekly sets and hypertrophy, J Sports Sci',
  'Schoenfeld et al. (2017): low- vs high-load training and hypertrophy, JSCR meta-analysis',
  'Helms et al. (2016): RIR-based RPE scale for resistance training',
  'ACOG Committee Opinion 804: Physical Activity and Exercise During Pregnancy (2020)',
  'PAR-Q+ (2024), PAR-Q+ Collaboration',
];

export interface Constraints {
  age: number;
  caution: boolean;
  maxDifficulty: number;
  targetDifficulty: number;
  allowHighImpact: boolean;
  allowSupine: boolean;
  allowProne: boolean;
  avoid: Set<string>;
  equipment: Set<Equipment>;
}

export function deriveConstraints(p: Profile): Constraints {
  const caution = p.screening.level !== 'clear' || !!p.pregnant;
  let maxDifficulty = { beginner: 2, intermediate: 4, advanced: 5 }[p.experience];
  let targetDifficulty = { beginner: 1.5, intermediate: 3, advanced: 4 }[p.experience];
  if (caution) maxDifficulty = Math.min(maxDifficulty, 2);
  if (p.age < 13) maxDifficulty = Math.min(maxDifficulty, 2);
  if (p.age >= 65) maxDifficulty = Math.min(maxDifficulty, 3);
  targetDifficulty = Math.min(targetDifficulty, maxDifficulty);

  const equipment = new Set<Equipment>(p.equipment);
  if (equipment.has('dumbbell_pair')) equipment.add('dumbbell');

  const lowerLimb = p.problemAreas.includes('knee') || p.problemAreas.includes('ankle');
  return {
    age: p.age,
    caution,
    maxDifficulty,
    targetDifficulty,
    allowHighImpact: !caution && p.age < 65 && !lowerLimb,
    allowSupine: !p.pregnant,
    allowProne: !p.pregnant,
    avoid: new Set(p.problemAreas),
    equipment,
  };
}

export function isEligible(e: Exercise, c: Constraints): boolean {
  if (e.minAge > c.age) return false;
  if (e.difficulty > c.maxDifficulty) return false;
  if (e.impact === 'high' && !c.allowHighImpact) return false;
  if (e.supine && !c.allowSupine) return false;
  if (e.prone && !c.allowProne) return false;
  if (e.stresses.some((s) => c.avoid.has(s))) return false;
  return e.requires.every((r) => c.equipment.has(r));
}

/** Best exercise for a movement pattern, preferring ones not used yet this week. */
export function pickExercise(
  pattern: Pattern,
  c: Constraints,
  used: Map<string, number>,
  exclude: Set<string> = new Set(),
): Exercise | undefined {
  const candidates = EXERCISES.filter((e) => e.pattern === pattern && isEligible(e, c) && !exclude.has(e.id));
  if (!candidates.length) return undefined;
  // very easy regressions are for children, older adults and cautious starts, not a healthy adult's default
  const adultDefault = c.age >= 13 && c.age < 65 && !c.caution;
  const score = (e: Exercise) =>
    -Math.abs(e.difficulty - c.targetDifficulty) * 2 -
    (adultDefault && REGRESSION_ONLY.has(e.id) ? 1 : 0) +
    (e.requires.length ? 0.6 : 0) + // external load helps hypertrophy progression
    (e.media?.length ? 0.4 : 0) -
    (used.get(e.id) ?? 0) * 1.5;
  return candidates.reduce((best, e) => (score(e) > score(best) ? e : best));
}

const REGRESSION_ONLY = new Set(['wall_pushup', 'sit_to_stand']);

type Family = 'strength' | 'yoga' | 'hiit' | 'kids';

interface Template {
  title: string;
  focus: string;
  slots: Pattern[];
}

const V_EMPHASIS: Pattern[] = ['v_pull', 'lateral_raise', 'h_pull'];

const STRENGTH_TEMPLATES: Record<string, Template> = {
  FB_A: { title: 'Toàn thân A', focus: 'Xô, ngực, chân, vai giữa', slots: ['v_pull', 'h_push', 'squat', 'lateral_raise', 'h_pull', 'core_anti_ext'] },
  FB_B: { title: 'Toàn thân B', focus: 'Lưng, vai, mông đùi sau', slots: ['h_pull', 'v_push', 'hinge', 'lateral_raise', 'v_pull', 'rear_delt', 'core_rotation'] },
  FB_C: { title: 'Toàn thân C', focus: 'Xô, ngực, chân, tay', slots: ['v_pull', 'h_push', 'lunge', 'lateral_raise', 'arm_flexion', 'arm_extension', 'core_flexion'] },
  UP_A: { title: 'Thân trên A', focus: 'Xô, ngực, vai', slots: ['v_pull', 'h_push', 'h_pull', 'lateral_raise', 'rear_delt', 'arm_extension'] },
  UP_B: { title: 'Thân trên B', focus: 'Lưng, vai, tay', slots: ['h_pull', 'v_push', 'v_pull', 'h_push', 'lateral_raise', 'arm_flexion'] },
  LO_A: { title: 'Thân dưới A', focus: 'Đùi trước, mông, bắp chân', slots: ['squat', 'hinge', 'lunge', 'calf', 'core_flexion'] },
  LO_B: { title: 'Thân dưới B', focus: 'Mông, đùi sau, core', slots: ['lunge', 'hinge', 'squat', 'calf', 'core_rotation'] },
  V_FOCUS: { title: 'Chuyên đề chữ V', focus: 'Vai giữa, xô, vai sau', slots: ['lateral_raise', 'v_pull', 'rear_delt', 'h_pull', 'lateral_raise', 'core_anti_ext'] },
  AGING: { title: 'Sức mạnh và thăng bằng', focus: 'Chân, lưng, thăng bằng', slots: ['squat', 'h_push', 'h_pull', 'hinge', 'balance', 'balance', 'core_anti_ext'] },
};

function strengthTemplates(goal: Profile['goal'], days: number): Template[] {
  const T = STRENGTH_TEMPLATES;
  if (goal === 'healthy_aging') return Array.from({ length: Math.min(days, 4) }, () => T.AGING);
  const byDays: Record<number, Template[]> = {
    1: [T.FB_A],
    2: [T.FB_A, T.FB_B],
    3: [T.FB_A, T.FB_B, T.FB_C],
    4: [T.UP_A, T.LO_A, T.UP_B, T.LO_B],
    5: [T.UP_A, T.LO_A, T.UP_B, T.LO_B, goal === 'vtaper' ? T.V_FOCUS : T.FB_C],
    6: [T.UP_A, T.LO_A, T.UP_B, T.LO_B, goal === 'vtaper' ? T.V_FOCUS : T.FB_C, T.FB_B],
  };
  return byDays[Math.min(Math.max(days, 1), 6)];
}

const YOGA_TEMPLATE: Template = {
  title: 'Yoga và linh hoạt',
  focus: 'Linh hoạt, thăng bằng, thở',
  slots: ['mobility', 'yoga_pose', 'yoga_pose', 'yoga_pose', 'balance', 'yoga_pose', 'core_anti_ext', 'yoga_pose'],
};
const HIIT_TEMPLATE: Template = {
  title: 'HIIT không dụng cụ',
  focus: 'Tim mạch, sức bền toàn thân',
  slots: ['conditioning', 'squat', 'h_push', 'conditioning', 'lunge', 'core_anti_ext'],
};
const KIDS_TEMPLATE: Template = {
  title: 'Vận động vui',
  focus: 'Phối hợp, sức mạnh tự nhiên, thăng bằng',
  slots: ['play', 'squat', 'h_push', 'balance', 'play', 'core_anti_ext', 'conditioning'],
};
const KIDS_SMALL_TEMPLATE: Template = {
  title: 'Trò chơi vận động',
  focus: 'Chạy nhảy, bò, giữ thăng bằng',
  slots: ['play', 'balance', 'conditioning', 'play', 'balance'],
};

function familyOf(p: Profile): Family {
  if (p.age < 13 || p.goal === 'kids_development') return 'kids';
  const d = new Set(p.disciplines);
  if (p.goal === 'flexibility' || (d.size > 0 && [...d].every((x) => x === 'yoga' || x === 'mobility'))) return 'yoga';
  if (d.size === 1 && d.has('hiit')) return 'hiit';
  return 'strength';
}

const COMPOUND = new Set<Pattern>(['h_push', 'v_push', 'h_pull', 'v_pull', 'squat', 'hinge', 'lunge']);

function prescribe(e: Exercise, p: Profile, c: Constraints, family: Family): Prescription {
  const caution = p.screening.level !== 'clear' || !!p.pregnant;
  const youth = p.age < 18;
  const exp = p.experience;
  let rir = { beginner: 3, intermediate: 2, advanced: 1 }[exp];
  if (caution || youth || p.age >= 65) rir = 3;

  if (e.mode === 'time') {
    const base = { beginner: 25, intermediate: 40, advanced: 50 }[exp];
    const seconds = family === 'yoga' ? 40 : family === 'kids' ? 30 : base;
    return { exerciseId: e.id, sets: family === 'yoga' ? 1 : 2, seconds, restSec: family === 'yoga' ? 10 : 45, perSide: e.unilateral };
  }

  const compound = COMPOUND.has(e.pattern);
  let reps: [number, number];
  if (family === 'kids') reps = [8, 12];
  else if (p.goal === 'strength' && compound && e.requires.length) reps = [5, 8];
  else if (p.goal === 'fat_loss' || p.goal === 'general_fitness' || p.goal === 'healthy_aging') reps = [10, 15];
  else if (compound) reps = e.requires.length ? [8, 12] : [8, 15];
  else reps = [12, 20];

  let sets = { beginner: 2, intermediate: 3, advanced: 3 }[exp];
  if (p.goal === 'vtaper' && V_EMPHASIS.includes(e.pattern) && !caution && !youth) sets += 1;
  if (caution || p.age < 13) sets = Math.min(sets, 2);

  const restSec = family === 'kids' ? 60 : compound ? (p.goal === 'strength' ? 150 : 90) : 60;
  return { exerciseId: e.id, sets, reps, rir: family === 'kids' ? undefined : rir, restSec, perSide: e.unilateral };
}

/** Rough seconds one prescription takes, including rest. */
export function prescriptionSeconds(rx: Prescription): number {
  const sides = rx.perSide ? 2 : 1;
  const work = rx.seconds ?? ((rx.reps ? (rx.reps[0] + rx.reps[1]) / 2 : 10) * 3.5);
  return rx.sets * (work * sides + rx.restSec) + 20; // 20 s set-up
}

export function blockSeconds(b: Block): number {
  if (b.circuit && b.rounds) {
    const perRound = b.items.reduce((s, rx) => s + (rx.seconds ?? 30) * (rx.perSide ? 2 : 1) + rx.restSec, 0);
    return perRound * b.rounds + 60;
  }
  return b.items.reduce((s, rx) => s + prescriptionSeconds(rx), 0);
}

function warmup(c: Constraints, upper: boolean, used: Map<string, number>): Block {
  const ids = ['march_in_place', 'arm_circles', upper ? 'open_book' : 'worlds_greatest_stretch', 'cat_cow'];
  const items = ids
    .map((id) => getExercise(id))
    .filter((e) => isEligible(e, c))
    .slice(0, 3)
    .map((e): Prescription => ({ exerciseId: e.id, sets: 1, seconds: 45, restSec: 5, perSide: e.unilateral }));
  items.forEach((i) => used.set(i.exerciseId, used.get(i.exerciseId) ?? 0));
  return { kind: 'warmup', title: 'Khởi động', items };
}

function cooldown(c: Constraints, upper: boolean): Block {
  const ids = upper
    ? ['doorway_chest_stretch', 'child_pose', 'supine_twist']
    : ['low_lunge_stretch', 'seated_forward_fold', 'child_pose'];
  const items = ids
    .map((id) => getExercise(id))
    .filter((e) => isEligible(e, c))
    .map((e): Prescription => ({ exerciseId: e.id, sets: 1, seconds: 30, restSec: 5, perSide: e.unilateral }));
  return { kind: 'cooldown', title: 'Giãn cơ', items };
}

function conditioningBlock(p: Profile, c: Constraints, used: Map<string, number>): Block | undefined {
  const picked: Exercise[] = [];
  for (let i = 0; i < 3; i++) {
    const e = pickExercise('conditioning', c, used, new Set(picked.map((x) => x.id)));
    if (e) picked.push(e);
  }
  if (!picked.length) return undefined;
  const caution = p.screening.level !== 'clear' || !!p.pregnant;
  const [work, rest, rounds] = caution
    ? [20, 40, 3]
    : ({ beginner: [20, 40, 4], intermediate: [30, 30, 5], advanced: [40, 20, 6] } as const)[p.experience];
  return {
    kind: 'conditioning',
    title: `Đốt năng lượng ${work}s tập / ${rest}s nghỉ`,
    circuit: true,
    rounds,
    items: picked.map((e) => ({ exerciseId: e.id, sets: 1, seconds: work, restSec: rest })),
  };
}

const UPPER = new Set<Pattern>(['h_push', 'v_push', 'h_pull', 'v_pull', 'lateral_raise', 'rear_delt', 'arm_flexion', 'arm_extension']);

function buildSession(
  t: Template,
  index: number,
  planId: string,
  p: Profile,
  c: Constraints,
  family: Family,
  used: Map<string, number>,
  warnings: Set<string>,
): Session {
  const upper = t.slots.filter((s) => UPPER.has(s)).length >= t.slots.length / 2;
  const main: Prescription[] = [];
  const inSession = new Set<string>();
  for (const slot of t.slots) {
    const e = pickExercise(slot, c, used, inSession);
    if (!e) {
      warnings.add(missingSlotWarning(slot));
      continue;
    }
    inSession.add(e.id);
    used.set(e.id, (used.get(e.id) ?? 0) + 1);
    main.push(prescribe(e, p, c, family));
  }

  const blocks: Block[] = [warmup(c, upper, used)];
  if (family === 'kids' || family === 'hiit') {
    const [work, rest] = family === 'kids' ? [30, 30] : p.experience === 'beginner' ? [20, 40] : [30, 30];
    blocks.push({
      kind: 'main',
      title: family === 'kids' ? 'Vòng vận động' : 'Vòng HIIT',
      circuit: true,
      rounds: family === 'kids' ? 2 : p.experience === 'beginner' ? 3 : 4,
      items: main.map((rx) => ({ exerciseId: rx.exerciseId, sets: 1, seconds: work, restSec: rest, perSide: rx.perSide })),
    });
  } else {
    blocks.push({ kind: 'main', title: 'Bài chính', items: main });
    if (family === 'strength' && (p.goal === 'fat_loss' || p.disciplines.includes('hiit'))) {
      const cond = conditioningBlock(p, c, used);
      if (cond) blocks.push(cond);
    }
  }
  blocks.push(cooldown(c, upper));

  const session: Session = {
    id: `${planId}-s${index + 1}`,
    title: t.title,
    focus: t.focus,
    blocks,
    estMinutes: 0,
  };
  fitToTime(session, p.minutesPerSession, p.goal);
  return session;
}

function missingSlotWarning(slot: Pattern): string {
  const tips: Partial<Record<Pattern, string>> = {
    v_pull: 'Thiếu bài kéo dọc cho xô. Xà đơn gắn cửa hoặc dây kháng lực sẽ giúp lưng rộng nhanh hơn.',
    lateral_raise: 'Thiếu bài dang vai. Một quả tạ đơn nhỏ hoặc dây kháng lực là đủ để tập vai giữa.',
    h_pull: 'Thiếu bài kéo ngang cho lưng. Dây kháng lực hoặc một quả tạ đơn sẽ bổ sung được.',
  };
  return tips[slot] ?? `Không có bài phù hợp cho nhóm "${slot}" với dụng cụ và giới hạn hiện tại.`;
}

/** Trim the session until it fits the user's time budget. */
export function fitToTime(s: Session, minutes: number, goal: Profile['goal']): void {
  const total = () => s.blocks.reduce((sum, b) => sum + blockSeconds(b), 0) / 60;
  const main = s.blocks.find((b) => b.kind === 'main')!;
  const cond = s.blocks.find((b) => b.kind === 'conditioning');
  const protect = goal === 'vtaper' ? V_EMPHASIS : [];

  // 1. shorten the conditioning circuit
  while (cond?.rounds && cond.rounds > 2 && total() > minutes) cond.rounds--;
  // 2. drop extra sets from non-emphasis lifts
  for (const rx of [...main.items].reverse()) {
    if (total() <= minutes) break;
    const pattern = getExercise(rx.exerciseId).pattern;
    if (rx.sets > 2 && !protect.includes(pattern)) rx.sets--;
  }
  // 3. shorten circuits
  while (main.circuit && main.rounds && main.rounds > 1 && total() > minutes) main.rounds--;
  // 4. drop the last non-emphasis exercises, keep at least 3
  while (!main.circuit && main.items.length > 3 && total() > minutes) {
    const idx = [...main.items]
      .map((rx, i) => ({ i, p: getExercise(rx.exerciseId).pattern }))
      .reverse()
      .find((x) => !protect.includes(x.p))?.i;
    main.items.splice(idx ?? main.items.length - 1, 1);
  }
  // 5. drop conditioning entirely
  if (cond && total() > minutes) s.blocks.splice(s.blocks.indexOf(cond), 1);
  // 6. shorter warm-up and cool-down (never below 2 warm-up items)
  for (const b of s.blocks.filter((x) => x.kind === 'warmup' || x.kind === 'cooldown')) {
    while (b.items.length > (b.kind === 'warmup' ? 2 : 1) && total() > minutes) b.items.pop();
    for (const rx of b.items) if (total() > minutes) rx.seconds = Math.min(rx.seconds ?? 30, 30);
  }
  // 7. emphasis lifts down to 2 sets, then everything down to 2 sets
  for (const rx of [...main.items].reverse()) if (total() > minutes && rx.sets > 2) rx.sets = 2;
  s.estMinutes = Math.round(total());
}

export function weeklySets(sessions: Session[]): Partial<Record<Muscle, number>> {
  const out: Partial<Record<Muscle, number>> = {};
  for (const s of sessions)
    for (const b of s.blocks) {
      if (b.kind !== 'main') continue;
      for (const rx of b.items) {
        const e = getExercise(rx.exerciseId);
        const sets = b.circuit ? (b.rounds ?? 1) : rx.sets;
        for (const m of e.primary) out[m] = (out[m] ?? 0) + sets;
        for (const m of e.secondary ?? []) out[m] = (out[m] ?? 0) + sets * 0.5;
      }
    }
  return out;
}

const SCHEDULES: Record<number, number[]> = {
  1: [0],
  2: [0, 3],
  3: [0, 2, 4],
  4: [0, 1, 3, 4],
  5: [0, 1, 2, 4, 5],
  6: [0, 1, 2, 3, 4, 5],
};

/** Equipment worth buying for this goal, cheapest first. */
export function suggestEquipment(p: Profile): { item: Equipment; why: string }[] {
  const have = new Set(p.equipment);
  const out: { item: Equipment; why: string }[] = [];
  if (p.age < 13) return out;
  if (!have.has('band'))
    out.push({ item: 'band', why: 'Rẻ, nhẹ, mở thêm bài kéo xô, dang vai và giãn vai sau.' });
  if ((p.goal === 'vtaper' || p.goal === 'muscle' || p.goal === 'strength') && !have.has('pullup_bar'))
    out.push({ item: 'pullup_bar', why: 'Bài kéo dọc (hít xà) là cách hiệu quả nhất để làm rộng lưng xô.' });
  if (have.has('dumbbell') && !have.has('dumbbell_pair') && p.goal !== 'flexibility')
    out.push({ item: 'dumbbell_pair', why: 'Thêm một quả tạ nữa (hoặc tạ điều chỉnh) giúp tăng tải dễ hơn khi bạn khỏe lên.' });
  if (!have.has('bench'))
    out.push({ item: 'bench', why: 'Một ghế chắc chắn mở thêm hít đất chân cao, squat Bulgaria, chống đẩy ghế.' });
  return out;
}

export type PlanResult = { ok: true; plan: Plan } | { ok: false; reason: string };

export function generatePlan(p: Profile, now = new Date()): PlanResult {
  if (p.screening.level === 'stop') return { ok: false, reason: screeningAdvice(p.screening) };
  if (p.age < 5)
    return { ok: false, reason: 'Trẻ dưới 5 tuổi nên vận động tự do qua vui chơi, chưa cần giáo án. WHO khuyên trẻ 3-4 tuổi vận động ít nhất 180 phút mỗi ngày.' };

  const c = deriveConstraints(p);
  const family = familyOf(p);
  const days = Math.min(Math.max(p.daysPerWeek, 1), 6);
  const planId = `plan-${now.getTime()}`;

  let templates: Template[];
  if (family === 'strength') templates = strengthTemplates(p.goal, days);
  else if (family === 'yoga') templates = Array.from({ length: days }, () => YOGA_TEMPLATE);
  else if (family === 'hiit') templates = Array.from({ length: Math.min(days, 4) }, () => HIIT_TEMPLATE);
  else templates = Array.from({ length: days }, () => (p.age < 7 ? KIDS_SMALL_TEMPLATE : KIDS_TEMPLATE));

  const used = new Map<string, number>();
  const warnings = new Set<string>();
  const sessions = templates.map((t, i) => buildSession(t, i, planId, p, c, family, used, warnings));
  const schedule = SCHEDULES[sessions.length] ?? SCHEDULES[days];

  const safetyNotes = [screeningAdvice(p.screening)];
  if (p.age < 18)
    safetyNotes.push('Người dưới 18 tuổi cần người lớn giám sát. Ưu tiên kỹ thuật đúng, không tập tới kiệt sức, không thử mức tạ tối đa.');
  if (family === 'kids')
    safetyNotes.push(
      'Về chiều cao: chưa có bằng chứng tập luyện làm chiều cao trưởng thành vượt mức di truyền. Điều có bằng chứng là vận động 60 phút mỗi ngày, ngủ đủ và ăn đủ chất giúp trẻ phát triển khỏe và có tư thế tốt (WHO 2020).',
    );
  if (p.pregnant)
    safetyNotes.push('Mang thai: cần bác sĩ sản đồng ý. Không nằm ngửa lâu sau 3 tháng đầu, không nằm sấp, không bật nhảy, dừng ngay nếu ra máu, chóng mặt, đau bụng (ACOG 2020).');
  if (p.age >= 65) safetyNotes.push('Trên 65 tuổi: tập thăng bằng ít nhất 3 buổi mỗi tuần, tập gần tường hoặc ghế để vịn (WHO 2020).');
  if (p.problemAreas.length)
    safetyNotes.push('Đã loại các bài tạo áp lực lên vùng bạn báo đau. Nếu cơn đau kéo dài trên 2 tuần, hãy gặp bác sĩ hoặc chuyên viên vật lý trị liệu.');

  const progressionNotes =
    family === 'strength'
      ? [
          'Tăng tiến kép: khi mọi hiệp đều đạt số rep cao nhất mà vẫn còn dư sức như mục tiêu, buổi sau tăng độ khó.',
          'Chỉ có một mức tạ: tăng rep, rồi thêm 1 hiệp, rồi tập chậm (hạ 3 giây), rồi chuyển sang biến thể khó hơn.',
          'Cứ 5 tuần thì có 1 tuần nhẹ (giảm khoảng 40% số hiệp) để cơ thể hồi phục.',
          'Nếu đau khớp trong một bài, app sẽ đổi sang biến thể dễ hơn.',
        ]
      : family === 'kids'
        ? ['Tăng dần thời gian vận động và độ phức tạp của trò chơi. Không tăng tạ cho trẻ dưới 13 tuổi.']
        : ['Tăng thời gian giữ tư thế 5-10 giây mỗi tuần khi thấy thoải mái.'];

  if (p.goal === 'vtaper')
    progressionNotes.unshift(
      'Body chữ V = vai giữa và lưng xô rộng, eo gọn. Plan dồn thêm hiệp cho xô và vai giữa. Eo gọn phụ thuộc chủ yếu vào lượng mỡ, tức là chế độ ăn, không phải bài tập bụng.',
    );
  if (p.goal === 'fat_loss')
    progressionNotes.unshift('Giảm mỡ đến chủ yếu từ ăn ít hơn mức tiêu hao một chút (khoảng 300-500 kcal/ngày) và ăn đủ đạm. Bài tập giúp giữ cơ.');

  const plan: Plan = {
    id: planId,
    createdAt: now.toISOString(),
    goal: p.goal,
    summary: `${sessions.length} buổi/tuần, trung bình ${Math.round(
      sessions.reduce((s, x) => s + x.estMinutes, 0) / sessions.length,
    )} phút`,
    sessions,
    schedule,
    weeklySets: weeklySets(sessions),
    safetyNotes,
    progressionNotes,
    sources: PLAN_SOURCES,
    warnings: [...warnings],
  };
  return { ok: true, plan };
}

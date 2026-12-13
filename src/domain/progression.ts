import { EXERCISE_BY_ID } from './catalog';
import { isEligible, type Constraints } from './engine';
import type { ExerciseLog, Prescription } from './types';

export type ProgressAction =
  | 'add_load'
  | 'add_reps'
  | 'add_set'
  | 'slow_tempo'
  | 'harder_variant'
  | 'add_time'
  | 'hold'
  | 'easier_variant'
  | 'reduce';

export interface ProgressSuggestion {
  action: ProgressAction;
  next: Prescription;
  message: string;
}

const REP_CAP = { compound: 20, isolation: 25 };
const MAX_SETS = 4;
const TIME_CAP = 60;

/**
 * Double progression adapted for a fixed load (one dumbbell or bodyweight):
 * reps -> one more set -> slower eccentric -> harder variant. With adjustable load, add load first.
 * Pain in any set always regresses to the easier variant.
 */
export function suggestNext(
  rx: Prescription,
  log: ExerciseLog,
  c: Constraints,
  opts: { canAddLoad?: boolean; targetRir?: number } = {},
): ProgressSuggestion {
  const ex = EXERCISE_BY_ID[rx.exerciseId];
  const sets = log.sets;
  const targetRir = opts.targetRir ?? rx.rir ?? 2;

  if (sets.some((s) => s.pain)) {
    const easier = ex?.easier ? EXERCISE_BY_ID[ex.easier] : undefined;
    if (easier && isEligible(easier, c))
      return {
        action: 'easier_variant',
        next: { ...rx, exerciseId: easier.id, tempo: undefined },
        message: `Bạn báo đau, buổi sau đổi sang "${easier.name.vi}". Nếu vẫn đau, bỏ bài này và hỏi bác sĩ.`,
      };
    return {
      action: 'reduce',
      next: { ...rx, sets: Math.max(1, rx.sets - 1) },
      message: 'Bạn báo đau: giảm 1 hiệp và tập biên độ ngắn hơn, không đau. Nếu vẫn đau, bỏ bài này và hỏi bác sĩ.',
    };
  }

  if (!sets.length) return { action: 'hold', next: rx, message: 'Chưa có dữ liệu, giữ nguyên.' };

  if (rx.seconds !== undefined) {
    const allHit = sets.every((s) => (s.seconds ?? 0) >= rx.seconds!);
    if (!allHit) return { action: 'hold', next: rx, message: 'Giữ nguyên thời gian đến khi hoàn thành đủ mọi hiệp.' };
    if (rx.seconds < TIME_CAP)
      return { action: 'add_time', next: { ...rx, seconds: rx.seconds + 5 }, message: 'Tốt! Buổi sau thêm 5 giây mỗi hiệp.' };
    return harderOrHold(rx, c, 'Đã đạt 60 giây.');
  }

  const [lo, hi] = rx.reps ?? [8, 12];
  const minReps = Math.min(...sets.map((s) => s.reps ?? 0));
  const avgRir = sets.reduce((a, s) => a + (s.rir ?? targetRir), 0) / sets.length;

  if (minReps < lo - 3) {
    const easier = ex?.easier ? EXERCISE_BY_ID[ex.easier] : undefined;
    if (easier && isEligible(easier, c))
      return {
        action: 'easier_variant',
        next: { ...rx, exerciseId: easier.id },
        message: `Bài này đang quá nặng. Buổi sau tập "${easier.name.vi}" để đủ số rep với kỹ thuật tốt.`,
      };
  }
  if (minReps < hi || avgRir < targetRir)
    return { action: 'hold', next: rx, message: `Giữ nguyên, cố gắng đạt ${hi} rep ở mọi hiệp mà vẫn dư khoảng ${targetRir} rep.` };

  if (opts.canAddLoad)
    return { action: 'add_load', next: rx, message: 'Mọi hiệp đã đạt rep cao nhất. Buổi sau tăng tạ nhẹ (1-2 kg) và quay về số rep thấp.' };

  const cap = ex && ['lateral_raise', 'rear_delt', 'arm_flexion', 'arm_extension', 'calf', 'core_flexion'].includes(ex.pattern)
    ? REP_CAP.isolation
    : REP_CAP.compound;
  if (hi + 2 <= cap)
    return {
      action: 'add_reps',
      next: { ...rx, reps: [lo + 2, hi + 2] },
      message: `Mọi hiệp đều đạt ${hi} rep. Buổi sau nâng mục tiêu lên ${lo + 2}-${hi + 2} rep.`,
    };
  if (rx.sets < MAX_SETS)
    return { action: 'add_set', next: { ...rx, sets: rx.sets + 1 }, message: 'Đã chạm trần số rep. Buổi sau thêm 1 hiệp.' };
  if (!rx.tempo)
    return {
      action: 'slow_tempo',
      next: { ...rx, tempo: '3-1-1', reps: [Math.max(6, lo - 4), Math.max(10, hi - 6)] },
      message: 'Buổi sau tập chậm: hạ 3 giây, dừng 1 giây, lên 1 giây. Số rep sẽ giảm, cơ vẫn chịu tải nhiều hơn.',
    };
  return harderOrHold(rx, c, 'Đã tập chậm ở mức rep cao.');
}

function harderOrHold(rx: Prescription, c: Constraints, why: string): ProgressSuggestion {
  const ex = EXERCISE_BY_ID[rx.exerciseId];
  const harder = ex?.harder ? EXERCISE_BY_ID[ex.harder] : undefined;
  if (harder && isEligible(harder, c))
    return {
      action: 'harder_variant',
      next: { ...rx, exerciseId: harder.id, tempo: undefined, reps: rx.reps ? [6, 10] : undefined, seconds: rx.seconds ? 20 : undefined },
      message: `${why} Chuyển sang "${harder.name.vi}".`,
    };
  return { action: 'hold', next: rx, message: `${why} Giữ nguyên và tập kỹ hơn, hoặc thêm dụng cụ để tăng tải.` };
}

/** Week n (1-based) of a 5-week cycle: week 5 cuts sets by about 40%. */
export function isDeloadWeek(weekIndex: number): boolean {
  return weekIndex > 0 && weekIndex % 5 === 0;
}

export function deloadSets(sets: number): number {
  return Math.max(1, Math.round(sets * 0.6));
}

/**
 * In a deload week the workout runs with fewer sets, so a suggestion built on it must not become the
 * plan: only a pain response carries over, applied to the stored prescription. Anything else keeps it.
 */
export function deloadSafe(stored: Prescription, s: ProgressSuggestion, deload: boolean): ProgressSuggestion {
  if (!deload) return s;
  if (s.action === 'easier_variant') return { ...s, next: { ...stored, exerciseId: s.next.exerciseId, tempo: undefined } };
  if (s.action === 'reduce') return { ...s, next: { ...stored, sets: Math.max(1, stored.sets - 1) } };
  return { action: 'hold', next: stored, message: 'Tuần giảm tải: giữ nguyên, tuần sau tập lại đủ hiệp như kế hoạch.' };
}

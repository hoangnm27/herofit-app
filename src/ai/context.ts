import { deriveConstraints } from '@/domain/engine';
import { getExercise } from '@/domain/catalog';
import { LABELS } from '@/domain/intent';
import { historyDigest, planSlots } from '@/domain/review';
import type { BodyMeasure, Plan, Prescription, Profile, WorkoutLog } from '@/domain/types';

/** Profile and plan in a few English lines for the AI. No name or other personal identifiers. */
export function profileContext(profile: Profile, plan: Plan): string {
  return [
    `Goal: ${LABELS.goal[profile.goal]}. Age ${profile.age}, sex ${profile.sex}, ${profile.experience}.`,
    `Equipment: ${profile.equipment.join(', ') || 'none'}. ${profile.daysPerWeek} days x ${profile.minutesPerSession} min.`,
    `Problem areas: ${profile.problemAreas.join(', ') || 'none'}. Screening: ${profile.screening.level}.${profile.pregnant ? ' Pregnant.' : ''}`,
    `Plan sessions: ${plan.sessions.map((s) => `${s.title}: ${s.blocks.find((b) => b.kind === 'main')?.items.map((i) => getExercise(i.exerciseId).name.en).join(', ')}`).join(' | ')}`,
  ].join('\n');
}

/** What the chat coach knows: profile, plan and a digest of the last weeks of training. */
export function coachContext(
  { profile, plan, logs, measures, overrides }: {
    profile?: Profile;
    plan?: Plan;
    logs: WorkoutLog[];
    measures: BodyMeasure[];
    overrides: Record<string, Prescription>;
  },
  now = new Date(),
): string {
  if (!profile || !plan) return 'No profile yet.';
  if (!logs.length) return `${profileContext(profile, plan)}\nNo workouts logged yet.`;
  const slots = planSlots(plan, overrides, deriveConstraints(profile));
  return `${profileContext(profile, plan)}\nTraining history:\n${historyDigest(logs, plan, slots, measures, now)}`;
}

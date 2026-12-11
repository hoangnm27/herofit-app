import type { SetLog, WorkoutLog } from './types';

/** A workout in progress, saved after every step so a killed app can pick it up again. */
export interface ActiveWorkout {
  planId: string;
  sessionIndex: number;
  sessionId: string;
  /** index of the current step in the workout's step list */
  step: number;
  logs: Record<string, SetLog[]>;
  /** training time so far, so a resumed session does not count the gap */
  elapsedMs: number;
  updatedAt: string;
}

/** Turn a saved in-progress workout into a log, for "save what I did" without finishing. */
export function logFromActive(a: ActiveWorkout, now = new Date()): WorkoutLog {
  return {
    id: `w-${now.getTime()}`,
    sessionId: a.sessionId,
    date: now.toISOString(),
    durationMin: Math.round(a.elapsedMs / 60000),
    exercises: Object.entries(a.logs).map(([exerciseId, sets]) => ({ exerciseId, sets })),
  };
}

/** Number of logged sets in a saved workout. */
export function loggedSets(a: ActiveWorkout): number {
  return Object.values(a.logs).reduce((n, sets) => n + sets.length, 0);
}

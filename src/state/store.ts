import Storage from 'expo-sqlite/kv-store';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import type { ChatMessage, ProviderId } from '@/ai/providers';
import { deriveConstraints } from '@/domain/engine';
import type { ProfileDraft } from '@/domain/intent';
import { deloadSafe, deloadSets, isDeloadWeek, suggestNext, type ProgressSuggestion } from '@/domain/progression';
import type { ActiveWorkout } from '@/domain/active';
import { EXERCISE_BY_ID } from '@/domain/catalog';
import { DEFAULT_REMINDER, type Reminder } from '@/domain/reminders';
import type { BodyMeasure, Plan, Prescription, Profile, Session, WorkoutLog } from '@/domain/types';

export { loggedSets, logFromActive, type ActiveWorkout } from '@/domain/active';

/** A plan change the user accepted from a review; undoable while the exercise has not moved on. */
export interface PlanChange {
  at: string;
  key: string;
  /** the override before the change; null = the plan's own prescription */
  prev: Prescription | null;
  /** what the user trained before the change */
  from: Prescription;
  next: Prescription;
  reason: string;
}

/** True while the change is still what the plan uses, so undoing it cannot erase later progress. */
export function canUndo(change: PlanChange, overrides: Record<string, Prescription>): boolean {
  return JSON.stringify(overrides[change.key]) === JSON.stringify(change.next);
}

interface State {
  profile?: Profile;
  draft?: ProfileDraft;
  goalText?: string;
  plan?: Plan;
  /** progressed prescriptions, keyed `${sessionId}#${index in main block}` */
  overrides: Record<string, Prescription>;
  logs: WorkoutLog[];
  measures: BodyMeasure[];
  chat: ChatMessage[];
  ai: { provider: ProviderId; model: string };
  active?: ActiveWorkout;
  reminder: Reminder;
  planChanges: PlanChange[];
  /** when the backup share sheet last closed; the file is the user's to keep */
  lastBackupAt?: string;
  backupSnoozedAt?: string;

  setDraft: (draft: ProfileDraft, goalText?: string) => void;
  setProfileAndPlan: (profile: Profile, plan: Plan) => void;
  finishWorkout: (log: WorkoutLog, session: Session) => ProgressSuggestion[];
  addMeasure: (m: BodyMeasure) => void;
  removeMeasure: (date: string) => void;
  applyPlanChange: (change: { key: string; from: Prescription; to: Prescription; reason: string }) => void;
  undoPlanChange: (at: string) => void;
  setChat: (chat: ChatMessage[]) => void;
  setAi: (ai: State['ai']) => void;
  saveActive: (a: ActiveWorkout) => void;
  clearActive: () => void;
  setReminder: (r: Reminder) => void;
  markBackedUp: () => void;
  snoozeBackup: () => void;
  reset: () => void;
}

const initial = {
  profile: undefined,
  draft: undefined,
  goalText: undefined,
  plan: undefined,
  overrides: {},
  logs: [],
  measures: [],
  chat: [],
  ai: { provider: 'none' as ProviderId, model: '' },
  active: undefined,
  reminder: DEFAULT_REMINDER,
  planChanges: [] as PlanChange[],
  lastBackupAt: undefined as string | undefined,
  backupSnoozedAt: undefined as string | undefined,
};

export const useStore = create<State>()(
  persist(
    (set, get) => ({
      ...initial,
      setDraft: (draft, goalText) => set({ draft, goalText: goalText ?? get().goalText }),
      setProfileAndPlan: (profile, plan) => set({ profile, plan, overrides: {}, active: undefined, planChanges: [] }),
      finishWorkout: (log, session) => {
        const { profile, overrides, plan } = get();
        const suggestions: ProgressSuggestion[] = [];
        const next = { ...overrides };
        // the session passed in is the effective one; in a deload week its sets are reduced
        const deload = plan ? isDeloadWeek(planWeek(plan)) : false;
        const planned = plan?.sessions.find((x) => x.id === session.id)?.blocks.find((b) => b.kind === 'main' && !b.circuit);
        if (profile) {
          const c = deriveConstraints(profile);
          const canAddLoad = profile.equipment.includes('dumbbell_pair') || profile.equipment.includes('kettlebell');
          const main = session.blocks.find((b) => b.kind === 'main' && !b.circuit);
          main?.items.forEach((rx, i) => {
            const exLog = log.exercises.find((e) => e.exerciseId === rx.exerciseId);
            if (!exLog?.sets.length) return;
            const key = `${session.id}#${i}`;
            const stored = overrides[key] ?? planned?.items[i] ?? rx;
            const s = deloadSafe(stored, suggestNext(rx, exLog, c, { canAddLoad: canAddLoad && !!rx.reps }), deload);
            suggestions.push(s);
            next[key] = s.next;
          });
        }
        set({ logs: [...get().logs, log], overrides: next, active: undefined });
        return suggestions;
      },
      addMeasure: (m) => set({ measures: [...get().measures, m].sort((a, b) => a.date.localeCompare(b.date)) }),
      removeMeasure: (date) => set({ measures: get().measures.filter((m) => m.date !== date) }),
      applyPlanChange: ({ key, from, to, reason }) => {
        const { overrides, planChanges } = get();
        const change: PlanChange = { at: new Date().toISOString(), key, prev: overrides[key] ?? null, from, next: to, reason };
        set({ overrides: { ...overrides, [key]: to }, planChanges: [...planChanges, change].slice(-20) });
      },
      undoPlanChange: (at) => {
        const { overrides, planChanges } = get();
        const change = planChanges.find((c) => c.at === at);
        if (!change || !canUndo(change, overrides)) return;
        const next = { ...overrides };
        if (change.prev) next[change.key] = change.prev;
        else delete next[change.key];
        set({ overrides: next, planChanges: planChanges.filter((c) => c.at !== at) });
      },
      setChat: (chat) => set({ chat: chat.slice(-60) }),
      setAi: (ai) => set({ ai }),
      saveActive: (active) => set({ active }),
      clearActive: () => set({ active: undefined }),
      setReminder: (reminder) => set({ reminder }),
      markBackedUp: () => set({ lastBackupAt: new Date().toISOString(), backupSnoozedAt: undefined }),
      snoozeBackup: () => set({ backupSnoozedAt: new Date().toISOString() }),
      reset: () => set({ ...initial }),
    }),
    { name: 'herofit-v1', storage: createJSONStorage(() => Storage), version: 1 },
  ),
);

/** Training week since the plan started, 1-based. */
export function planWeek(plan: Plan, now = new Date()): number {
  return Math.floor((now.getTime() - new Date(plan.createdAt).getTime()) / (7 * 86_400_000)) + 1;
}

/** The session as it should be trained today: progression overrides plus deload weeks. */
export function effectiveSession(session: Session, overrides: Record<string, Prescription>, week: number): Session {
  const deload = isDeloadWeek(week);
  // a plan keeps the prescriptions it was made with, so a two-sided exercise is read from the catalog
  const sides = (rx: Prescription): Prescription =>
    rx.perSide || !EXERCISE_BY_ID[rx.exerciseId]?.unilateral ? rx : { ...rx, perSide: true };
  return {
    ...session,
    blocks: session.blocks.map((b) => {
      if (b.kind !== 'main') return { ...b, items: b.items.map(sides) };
      return {
        ...b,
        items: b.items.map((rx, i) => {
          const o = sides(b.circuit ? rx : (overrides[`${session.id}#${i}`] ?? rx));
          return deload ? { ...o, sets: deloadSets(o.sets) } : o;
        }),
      };
    }),
  };
}

/** Index into plan.sessions for the next workout: rotate through sessions by completed count. */
export function nextSessionIndex(plan: Plan, logs: WorkoutLog[]): number {
  const done = logs.filter((l) => l.sessionId.startsWith(plan.id)).length;
  return done % plan.sessions.length;
}


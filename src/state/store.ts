import Storage from 'expo-sqlite/kv-store';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import type { ChatMessage, ProviderId } from '@/ai/providers';
import { deriveConstraints } from '@/domain/engine';
import type { ProfileDraft } from '@/domain/intent';
import { deloadSets, isDeloadWeek, suggestNext, type ProgressSuggestion } from '@/domain/progression';
import type { ActiveWorkout } from '@/domain/active';
import { DEFAULT_REMINDER, type Reminder } from '@/domain/reminders';
import type { BodyMeasure, Plan, Prescription, Profile, Session, WorkoutLog } from '@/domain/types';

export { loggedSets, logFromActive, type ActiveWorkout } from '@/domain/active';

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

  setDraft: (draft: ProfileDraft, goalText?: string) => void;
  setProfileAndPlan: (profile: Profile, plan: Plan) => void;
  finishWorkout: (log: WorkoutLog, session: Session) => ProgressSuggestion[];
  addMeasure: (m: BodyMeasure) => void;
  removeMeasure: (date: string) => void;
  setChat: (chat: ChatMessage[]) => void;
  setAi: (ai: State['ai']) => void;
  saveActive: (a: ActiveWorkout) => void;
  clearActive: () => void;
  setReminder: (r: Reminder) => void;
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
};

export const useStore = create<State>()(
  persist(
    (set, get) => ({
      ...initial,
      setDraft: (draft, goalText) => set({ draft, goalText: goalText ?? get().goalText }),
      setProfileAndPlan: (profile, plan) => set({ profile, plan, overrides: {}, active: undefined }),
      finishWorkout: (log, session) => {
        const { profile, overrides } = get();
        const suggestions: ProgressSuggestion[] = [];
        const next = { ...overrides };
        if (profile) {
          const c = deriveConstraints(profile);
          const canAddLoad = profile.equipment.includes('dumbbell_pair') || profile.equipment.includes('kettlebell');
          const main = session.blocks.find((b) => b.kind === 'main' && !b.circuit);
          main?.items.forEach((rx, i) => {
            const exLog = log.exercises.find((e) => e.exerciseId === rx.exerciseId);
            if (!exLog?.sets.length) return;
            const s = suggestNext(rx, exLog, c, { canAddLoad: canAddLoad && !!rx.reps });
            suggestions.push(s);
            next[`${session.id}#${i}`] = s.next;
          });
        }
        set({ logs: [...get().logs, log], overrides: next, active: undefined });
        return suggestions;
      },
      addMeasure: (m) => set({ measures: [...get().measures, m].sort((a, b) => a.date.localeCompare(b.date)) }),
      removeMeasure: (date) => set({ measures: get().measures.filter((m) => m.date !== date) }),
      setChat: (chat) => set({ chat: chat.slice(-60) }),
      setAi: (ai) => set({ ai }),
      saveActive: (active) => set({ active }),
      clearActive: () => set({ active: undefined }),
      setReminder: (reminder) => set({ reminder }),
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
  return {
    ...session,
    blocks: session.blocks.map((b) => {
      if (b.kind !== 'main') return b;
      return {
        ...b,
        items: b.items.map((rx, i) => {
          const o = b.circuit ? rx : (overrides[`${session.id}#${i}`] ?? rx);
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


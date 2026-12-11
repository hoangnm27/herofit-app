// Pure domain types. Nothing in src/domain may import React Native, so it stays unit-testable.

export type Equipment =
  | 'dumbbell' // at least one dumbbell
  | 'dumbbell_pair'
  | 'pullup_bar'
  | 'band'
  | 'bench' // or a sturdy chair / sofa edge
  | 'dip_bars' // or two sturdy chairs
  | 'kettlebell'
  | 'mat'
  | 'jump_rope';

export type Discipline = 'strength' | 'calisthenics' | 'yoga' | 'hiit' | 'mobility' | 'kids';

export type Goal =
  | 'vtaper' // wide shoulders and back, narrow waist
  | 'muscle'
  | 'fat_loss'
  | 'strength'
  | 'general_fitness'
  | 'flexibility'
  | 'kids_development'
  | 'healthy_aging';

export type Experience = 'beginner' | 'intermediate' | 'advanced';
export type Sex = 'male' | 'female' | 'other';

export type Muscle =
  | 'chest'
  | 'lats'
  | 'upper_back'
  | 'front_delts'
  | 'side_delts'
  | 'rear_delts'
  | 'biceps'
  | 'triceps'
  | 'forearms'
  | 'quads'
  | 'hamstrings'
  | 'glutes'
  | 'calves'
  | 'abs'
  | 'obliques'
  | 'lower_back'
  | 'cardio'
  | 'mobility';

export type Pattern =
  | 'h_push'
  | 'v_push'
  | 'h_pull'
  | 'v_pull'
  | 'squat'
  | 'hinge'
  | 'lunge'
  | 'lateral_raise'
  | 'rear_delt'
  | 'arm_flexion'
  | 'arm_extension'
  | 'core_anti_ext'
  | 'core_flexion'
  | 'core_rotation'
  | 'calf'
  | 'conditioning'
  | 'mobility'
  | 'yoga_pose'
  | 'balance'
  | 'play';

export type BodyArea = 'shoulder' | 'lower_back' | 'knee' | 'wrist' | 'elbow' | 'neck' | 'hip' | 'ankle';

export interface MediaCredit {
  author: string;
  license: string; // e.g. "CC BY-SA 4.0"
  source: string; // page or API URL
}

export interface Media {
  /** video: mp4 clip; gif: looping animation; image: still photo of the position */
  kind: 'video' | 'gif' | 'image';
  uri: string;
  credit: MediaCredit;
  /** true when the clip shows a close variant, not the exact move */
  approximate?: boolean;
}

export interface Exercise {
  id: string;
  name: { vi: string; en: string };
  disciplines: Discipline[];
  pattern: Pattern;
  primary: Muscle[];
  secondary?: Muscle[];
  /** every item is required; empty = bodyweight */
  requires: Equipment[];
  unilateral?: boolean;
  /** 1 = anyone can do it, 5 = advanced skill */
  difficulty: 1 | 2 | 3 | 4 | 5;
  minAge: number;
  /** joints this move loads; skipped when the user reports a problem there */
  stresses: BodyArea[];
  impact: 'none' | 'low' | 'high';
  /** lying on the back; limited in pregnancy after the first trimester (ACOG) */
  supine?: boolean;
  /** lying face down; left out in pregnancy, where the belly takes the body weight */
  prone?: boolean;
  mode: 'reps' | 'time';
  cues: string[];
  mistakes: string[];
  media?: Media[];
  /** easier and harder variants, used by progression and pain handling */
  easier?: string;
  harder?: string;
}

export type ScreeningLevel = 'clear' | 'caution' | 'stop';

export interface ScreeningResult {
  level: ScreeningLevel;
  reasons: string[];
  answeredAt: string; // ISO date
}

export interface Profile {
  name?: string;
  age: number;
  sex: Sex;
  heightCm?: number;
  weightKg?: number;
  experience: Experience;
  goal: Goal;
  disciplines: Discipline[];
  equipment: Equipment[];
  daysPerWeek: number; // 1..7
  minutesPerSession: number; // 10..120
  problemAreas: BodyArea[];
  pregnant?: boolean;
  screening: ScreeningResult;
}

export interface Prescription {
  exerciseId: string;
  sets: number;
  reps?: [number, number];
  seconds?: number;
  restSec: number;
  /** reps in reserve target: stop this many reps before failure */
  rir?: number;
  tempo?: string; // e.g. "3-1-1" eccentric-pause-concentric seconds
  perSide?: boolean;
  note?: string;
}

export interface Block {
  kind: 'warmup' | 'main' | 'conditioning' | 'cooldown';
  title: string;
  items: Prescription[];
  /** circuit = rotate through items each round */
  circuit?: boolean;
  rounds?: number;
}

export interface Session {
  id: string;
  title: string;
  focus: string;
  blocks: Block[];
  estMinutes: number;
}

export interface Plan {
  id: string;
  createdAt: string;
  goal: Goal;
  summary: string;
  sessions: Session[];
  /** weekday index (0 = Monday) for each session, same length as sessions */
  schedule: number[];
  weeklySets: Partial<Record<Muscle, number>>;
  safetyNotes: string[];
  progressionNotes: string[];
  sources: string[];
  warnings: string[];
}

export interface SetLog {
  reps?: number;
  seconds?: number;
  rir?: number; // how many more reps the user felt they had
  pain?: boolean;
}

export interface ExerciseLog {
  exerciseId: string;
  sets: SetLog[];
}

export interface WorkoutLog {
  id: string;
  sessionId: string;
  date: string; // ISO
  durationMin: number;
  exercises: ExerciseLog[];
  feeling?: 1 | 2 | 3 | 4 | 5;
}

export interface BodyMeasure {
  date: string;
  weightKg?: number;
  waistCm?: number;
  shoulderCm?: number; // circumference around the delts
  chestCm?: number;
}

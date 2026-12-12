/**
 * A simple jointed figure for exercises that have no licence-safe video.
 *
 * A pose is a set of absolute bone angles in degrees, measured from straight down and positive toward the
 * figure's front (screen right): 0 = pointing down, 90 = pointing forward, 180 = pointing up. Bone lengths
 * stay fixed while angles interpolate, so limbs never stretch. `len` shortens a bone to show it pointing
 * toward or away from the camera.
 *
 * Every function here is a worklet, so the animation runs on the UI thread without React renders.
 */

export type Bone = 'torso' | 'neck' | 'upperArmN' | 'foreArmN' | 'upperArmF' | 'foreArmF' | 'thighN' | 'shinN' | 'thighF' | 'shinF' | 'footN' | 'footF';

export interface Pose {
  /** hip position in figure units (the stage is 200 x 120, floor at y = 110) */
  hip: [number, number];
  torso: number;
  neck?: number;
  /** near arm: upper arm, forearm */
  armN: [number, number];
  armF: [number, number];
  /** near leg: thigh, shin */
  legN: [number, number];
  legF: [number, number];
  /** foot angles; default: at right angles to the shin, pointing forward */
  footN?: number;
  footF?: number;
  /** length factor per bone (1 = full), for limbs pointing toward or away from the camera */
  len?: Partial<Record<Bone, number>>;
  /** extra point the band is drawn to, e.g. a high anchor; the band runs to the near hand */
  band?: [number, number];
}

export interface Keyframe {
  pose: Pose;
  /** seconds to move from the previous keyframe into this one */
  move: number;
  /** seconds to hold this pose */
  hold?: number;
}

export type Prop =
  | { kind: 'floor' }
  | { kind: 'wall'; x: number }
  | { kind: 'bar'; y: number; x1: number; x2: number }
  | { kind: 'box'; x: number; y: number; w: number; h: number }
  | { kind: 'anchor'; x: number; y: number };

export interface FigureAnimation {
  /** 'side' = profile view facing right; 'front' = facing the camera, near = figure's left */
  view: 'side' | 'front';
  frames: Keyframe[];
  props: Prop[];
  /** one line under the figure, e.g. "Nhìn từ bên cạnh" */
  caption?: string;
}

export const STAGE = { w: 200, h: 120, floor: 110 };

const LENGTHS: Record<Bone, number> = {
  torso: 30,
  neck: 9,
  upperArmN: 14,
  foreArmN: 13,
  upperArmF: 14,
  foreArmF: 13,
  thighN: 20,
  shinN: 20,
  thighF: 20,
  shinF: 20,
  footN: 6,
  footF: 6,
};
export const HEAD_R = 6;

export interface Points {
  hip: [number, number];
  hipN: [number, number];
  hipF: [number, number];
  neck: [number, number];
  shoulderN: [number, number];
  shoulderF: [number, number];
  head: [number, number];
  elbowN: [number, number];
  handN: [number, number];
  elbowF: [number, number];
  handF: [number, number];
  kneeN: [number, number];
  ankleN: [number, number];
  toeN: [number, number];
  kneeF: [number, number];
  ankleF: [number, number];
  toeF: [number, number];
  band?: [number, number];
}

function step(from: [number, number], angle: number, length: number): [number, number] {
  'worklet';
  const r = (angle * Math.PI) / 180;
  return [from[0] + Math.sin(r) * length, from[1] + Math.cos(r) * length];
}

function boneLen(p: Pose, b: Bone): number {
  'worklet';
  const f = p.len?.[b];
  return LENGTHS[b] * (f === undefined ? 1 : f);
}

/** Joint positions of a pose. In the front view the shoulders and hips sit apart, left and right. */
export function solve(p: Pose, view: 'side' | 'front'): Points {
  'worklet';
  const hip = p.hip;
  const neck = step(hip, p.torso, boneLen(p, 'torso'));
  const head = step(neck, p.neck ?? p.torso, boneLen(p, 'neck'));
  const spreadS = view === 'front' ? 8 : 0;
  const spreadH = view === 'front' ? 4 : 0;
  const shoulderN: [number, number] = [neck[0] - spreadS, neck[1] + 2];
  const shoulderF: [number, number] = [neck[0] + spreadS, neck[1] + 2];
  const hipN: [number, number] = [hip[0] - spreadH, hip[1]];
  const hipF: [number, number] = [hip[0] + spreadH, hip[1]];
  const elbowN = step(shoulderN, p.armN[0], boneLen(p, 'upperArmN'));
  const handN = step(elbowN, p.armN[1], boneLen(p, 'foreArmN'));
  const elbowF = step(shoulderF, p.armF[0], boneLen(p, 'upperArmF'));
  const handF = step(elbowF, p.armF[1], boneLen(p, 'foreArmF'));
  const kneeN = step(hipN, p.legN[0], boneLen(p, 'thighN'));
  const ankleN = step(kneeN, p.legN[1], boneLen(p, 'shinN'));
  const kneeF = step(hipF, p.legF[0], boneLen(p, 'thighF'));
  const ankleF = step(kneeF, p.legF[1], boneLen(p, 'shinF'));
  const toeN = step(ankleN, p.footN ?? p.legN[1] + 90, boneLen(p, 'footN'));
  const toeF = step(ankleF, p.footF ?? p.legF[1] + 90, boneLen(p, 'footF'));
  return { hip, hipN, hipF, neck, shoulderN, shoulderF, head, elbowN, handN, elbowF, handF, kneeN, ankleN, toeN, kneeF, ankleF, toeF, band: p.band };
}

function mix(a: number, b: number, t: number): number {
  'worklet';
  return a + (b - a) * t;
}

function mixPair(a: [number, number], b: [number, number], t: number): [number, number] {
  'worklet';
  return [mix(a[0], b[0], t), mix(a[1], b[1], t)];
}

/** Angles turn the short way round, so 179 -> -179 is a 2 degree move, not a full spin. */
function mixAngle(a: number, b: number, t: number): number {
  'worklet';
  const d = ((((b - a) % 360) + 540) % 360) - 180;
  return a + d * t;
}

function mixAngles(a: [number, number], b: [number, number], t: number): [number, number] {
  'worklet';
  return [mixAngle(a[0], b[0], t), mixAngle(a[1], b[1], t)];
}

const BONES: Bone[] = ['torso', 'neck', 'upperArmN', 'foreArmN', 'upperArmF', 'foreArmF', 'thighN', 'shinN', 'thighF', 'shinF', 'footN', 'footF'];

/** Pose between two keyframes; t in 0..1 is already eased. */
export function blend(a: Pose, b: Pose, t: number): Pose {
  'worklet';
  const len: Partial<Record<Bone, number>> = {};
  for (const k of BONES) {
    const la = a.len?.[k] ?? 1;
    const lb = b.len?.[k] ?? 1;
    if (la !== 1 || lb !== 1) len[k] = mix(la, lb, t);
  }
  return {
    hip: mixPair(a.hip, b.hip, t),
    torso: mixAngle(a.torso, b.torso, t),
    neck: mixAngle(a.neck ?? a.torso, b.neck ?? b.torso, t),
    armN: mixAngles(a.armN, b.armN, t),
    armF: mixAngles(a.armF, b.armF, t),
    legN: mixAngles(a.legN, b.legN, t),
    legF: mixAngles(a.legF, b.legF, t),
    footN: mixAngle(a.footN ?? a.legN[1] + 90, b.footN ?? b.legN[1] + 90, t),
    footF: mixAngle(a.footF ?? a.legF[1] + 90, b.footF ?? b.legF[1] + 90, t),
    len,
    band: a.band && b.band ? mixPair(a.band, b.band, t) : a.band ?? b.band,
  };
}

/** Length of one loop in seconds. */
export function loopSeconds(frames: Keyframe[]): number {
  'worklet';
  let total = 0;
  for (const f of frames) total += f.move + (f.hold ?? 0);
  return total;
}

/**
 * Pose at time `s` seconds into the loop. Keyframe i is reached after its `move` and held for its `hold`;
 * the loop then moves from the last keyframe back into the first. Moves ease in and out.
 */
export function poseAt(frames: Keyframe[], s: number): Pose {
  'worklet';
  const total = loopSeconds(frames);
  let t = total > 0 ? s % total : 0;
  for (let i = 0; i < frames.length; i++) {
    const f = frames[i];
    const prev = frames[(i - 1 + frames.length) % frames.length].pose;
    if (t < f.move) {
      const x = t / f.move;
      return blend(prev, f.pose, (1 - Math.cos(Math.PI * x)) / 2);
    }
    t -= f.move;
    if (t < (f.hold ?? 0)) return f.pose;
    t -= f.hold ?? 0;
  }
  return frames[frames.length - 1].pose;
}

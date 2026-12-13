// Poses a CC0 skinned human (Quaternius Universal Base Characters, Superhero male) from HeroFit's 2D
// figure keyframes, and renders it. The 2D keyframes give the hip position, torso and neck angles,
// limb angles and which hands or feet are planted; limbs are re-solved with the model's own lengths.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { FIGURES } from '../../src/ui/figure/animations';
import { loopSeconds, poseAt, solve, STAGE, type Keyframe, type Pose, type Points, type Prop } from '../../src/ui/figure/skeleton';

const BG = 0x1e2330; // the app's media card colour, so the clip blends into the card
const F = STAGE.floor;
type V3 = THREE.Vector3;
const v = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const X = v(1, 0, 0);

// ------------------------------------------------------------------------------------------------
// model

let body: THREE.Object3D;
let armature: THREE.Object3D;
const B: Record<string, THREE.Bone> = {};
interface Rest {
  q: THREE.Quaternion; // rest world rotation
  dir: V3; // rest world direction bone -> child
  ref: V3; // rest world reference axis, at right angles to dir
  len: number;
}
const rest: Record<string, Rest> = {};
let S = 0.022; // metres per figure unit, set from the leg length
let ANKLE_H = 0.086;
const WRIST_H = 0.055; // wrist above the floor with the palm flat

function wpos(b: THREE.Object3D) {
  return b.getWorldPosition(v());
}
function wquat(b: THREE.Object3D) {
  return b.getWorldQuaternion(new THREE.Quaternion());
}

function remember(name: string, child: string, ref: V3) {
  const b = B[name];
  const d = wpos(B[child]).sub(wpos(b));
  const dir = d.clone().normalize();
  rest[name] = { q: wquat(b), dir, ref: ref.clone().sub(dir.clone().multiplyScalar(ref.dot(dir))).normalize(), len: d.length() };
}

/** turn a bone (in world terms) so its rest direction points along dir and its rest ref along ref */
function aim(name: string, dir: V3, ref: V3) {
  const r = rest[name];
  const b = B[name];
  const d = dir.clone().normalize();
  let rf = ref.clone().sub(d.clone().multiplyScalar(ref.dot(d)));
  if (rf.lengthSq() < 1e-6) rf = r.ref.clone().sub(d.clone().multiplyScalar(r.ref.dot(d)));
  rf.normalize();
  const mr = new THREE.Matrix4().makeBasis(r.dir, r.ref, new THREE.Vector3().crossVectors(r.dir, r.ref));
  const mt = new THREE.Matrix4().makeBasis(d, rf, new THREE.Vector3().crossVectors(d, rf));
  const rot = new THREE.Quaternion().setFromRotationMatrix(mt.multiply(mr.transpose()));
  const world = rot.multiply(r.q);
  const parentQ = wquat(b.parent!);
  b.quaternion.copy(parentQ.invert().multiply(world));
  b.updateMatrixWorld(true);
}

/** rotate a bone in world terms by q, on top of its rest world rotation */
function turn(name: string, q: THREE.Quaternion) {
  const b = B[name];
  const world = q.clone().multiply(rest[name].q);
  b.quaternion.copy(wquat(b.parent!).invert().multiply(world));
  b.updateMatrixWorld(true);
}

async function loadBody(scene: THREE.Scene) {
  const loader = new GLTFLoader();
  const g = await loader.loadAsync('http://assets.local/Superhero_Male_FullBody.gltf');
  body = g.scene;
  body.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh) {
      m.castShadow = true;
      m.frustumCulled = false;
    }
    if ((o as THREE.Bone).isBone) B[o.name] = o as THREE.Bone;
    if (m.isMesh) {
      const mt = m.material as THREE.MeshStandardMaterial;
      if (/Superhero/i.test(mt.name)) {
        mt.roughnessMap = null;
        mt.roughness = 0.58;
        mt.metalness = 0;
        mt.needsUpdate = true;
      }
    }
  });
  armature = body.getObjectByName('Armature')!;
  scene.add(body);
  const hair = (await loader.loadAsync('http://assets.local/Hair_Buzzed.gltf')).scene;
  hair.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh) {
      (m.material as THREE.MeshStandardMaterial).color.setHex(0x2a2420);
      m.castShadow = true;
    }
  });
  body.updateMatrixWorld(true);
  // hair is modelled around the rest head: keep that offset while the head moves
  const head = B['Head'];
  const inv = head.matrixWorld.clone().invert();
  hair.applyMatrix4(inv);
  head.add(hair);
  body.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh && /Hair|Brow/i.test(((m.material as THREE.Material).name || '') + m.name)) (m.material as THREE.MeshStandardMaterial).color?.setHex(0x2a2420);
  });

  const down = v(0, -1, 0);
  for (const s of ['r', 'l']) {
    remember(`thigh_${s}`, `calf_${s}`, X);
    remember(`calf_${s}`, `foot_${s}`, X);
    remember(`foot_${s}`, `ball_${s}`, X);
    remember(`upperarm_${s}`, `lowerarm_${s}`, down);
    remember(`lowerarm_${s}`, `hand_${s}`, down);
    remember(`hand_${s}`, `middle_01_${s}`, down);
  }
  remember('pelvis', 'neck_01', X);
  remember('neck_01', 'Head', X);
  const legLen = rest.thigh_r.len + rest.calf_r.len;
  S = legLen / 40;
  ANKLE_H = wpos(B.foot_r).y;
  return { legLen };
}

// ------------------------------------------------------------------------------------------------
// pose

/** direction of a 2D figure angle (0 = down, 90 = forward, 180 = up) in the side view */
const dirOf = (a: number) => {
  const r = (a * Math.PI) / 180;
  return v(0, -Math.cos(r), Math.sin(r));
};
/** 2D stage point to world, ignoring the side-to-side axis */
const W = (p: [number, number]) => v(0, (F - p[1]) * S, (p[0] - 100) * S);

interface Surface {
  kind: 'floor' | 'box' | 'bar';
  y: number; // 2D
  x1: number;
  x2: number;
}
function surfaces(props: Prop[]): Surface[] {
  const s: Surface[] = [{ kind: 'floor', y: F, x1: -1e9, x2: 1e9 }];
  for (const p of props) {
    if (p.kind === 'box') s.push({ kind: 'box', y: p.y, x1: p.x - 2, x2: p.x + p.w + 2 });
    if (p.kind === 'bar') s.push({ kind: 'bar', y: p.y, x1: p.x1, x2: p.x2 });
  }
  return s;
}
function contactOf(pt: [number, number], surf: Surface[], tol = 2.5): Surface | null {
  let best: Surface | null = null;
  for (const s of surf) if (Math.abs(pt[1] - s.y) <= tol && pt[0] >= s.x1 && pt[0] <= s.x2) if (!best || s.y < best.y) best = s;
  return best;
}

/**
 * Two-bone limb in the side plane through `root`: either along the 2D angles, or planted on a surface
 * with the same straightness as in 2D.
 */
function limb(
  root: V3,
  l1: number,
  l2: number,
  angles: [number, number],
  planted: { at: V3; bend: number } | null,
): [V3, V3] {
  if (!planted) return [dirOf(angles[0]), dirOf(angles[1])];
  const t = v(root.x, planted.at.y, planted.at.z);
  const d = t.clone().sub(root);
  const dist = Math.min(d.length(), l1 + l2 - 1e-4);
  const a = Math.acos(THREE.MathUtils.clamp((l1 * l1 + dist * dist - l2 * l2) / (2 * l1 * dist), -1, 1));
  // rotate the root->target direction about the side axis by +-a; bend picks the side the joint goes
  const base = d.clone().normalize();
  const upper = base.clone().applyAxisAngle(X, a * planted.bend);
  const mid = root.clone().addScaledVector(upper, l1);
  const lower = root.clone().addScaledVector(base, dist).sub(mid).normalize();
  return [upper, lower];
}

/** which way the middle joint sits, seen from the side: +1 or -1, matching applyAxisAngle about X */
function bendSign(a: [number, number], b: [number, number], c: [number, number]) {
  // 2D: x forward = world z, y down = world -y
  const A = W(a), Bv = W(b), C = W(c);
  const ac = C.clone().sub(A).normalize();
  const ab = Bv.clone().sub(A).normalize();
  const cr = new THREE.Vector3().crossVectors(ac, ab);
  return cr.x >= 0 ? 1 : -1;
}


/** the two keyframes around time s and the eased progress between them (same timing as poseAt) */
function keysAt(frames: Keyframe[], s: number): { a: Pose; b: Pose; t: number } {
  const total = loopSeconds(frames);
  let t = total > 0 ? s % total : 0;
  for (let i = 0; i < frames.length; i++) {
    const f = frames[i];
    const prev = frames[(i - 1 + frames.length) % frames.length].pose;
    if (t < f.move) return { a: prev, b: f.pose, t: (1 - Math.cos((Math.PI * t) / f.move)) / 2 };
    t -= f.move;
    if (t < (f.hold ?? 0)) return { a: f.pose, b: f.pose, t: 0 };
    t -= f.hold ?? 0;
  }
  const last = frames[frames.length - 1].pose;
  return { a: last, b: last, t: 0 };
}

/** hand and foot points that move in straight lines between keyframes, so planted ones stay put */
function endsAt(frames: Keyframe[], s: number) {
  const { a, b, t } = keysAt(frames, s);
  const pa = solve(a, 'side');
  const pb = solve(b, 'side');
  const m = (x: [number, number], y: [number, number]): [number, number] => [x[0] + (y[0] - x[0]) * t, x[1] + (y[1] - x[1]) * t];
  return { handN: m(pa.handN, pb.handN), handF: m(pa.handF, pb.handF), ankleN: m(pa.ankleN, pb.ankleN), ankleF: m(pa.ankleF, pb.ankleF) };
}

interface Plan {
  id: string;
  surf: Surface[];
  handMode: { N: 'medial' | 'down' | 'grip'; F: 'medial' | 'down' | 'grip' };
  lift: number; // whole-body vertical correction for this loop (bar hangs)
  armShift: number; // forward offset of the 3D shoulders from the 2D ones (the trunks differ in length)
}

function planFor(id: string): Plan {
  const f = FIGURES[id];
  const surf = surfaces(f.props);
  const mode = (side: 'N' | 'F') => {
    let m: 'medial' | 'down' | 'grip' = 'medial';
    for (const k of f.frames) {
      const p = solve(k.pose, 'side');
      const c = contactOf(side === 'N' ? p.handN : p.handF, surf);
      if (c?.kind === 'bar') m = 'grip';
      else if (c && m !== 'grip') m = 'down';
    }
    return m;
  };
  return { id, surf, handMode: { N: mode('N'), F: mode('F') }, lift: 0, armShift: 0 };
}

/** ankle height above the floor for a planted foot at 2D foot angle a (90 = flat, smaller = on the toes) */
function ankleHeight(a: number) {
  const tilt = ((a - 27) * Math.PI) / 180;
  return Math.max(ANKLE_H, 0.015 + rest.foot_r.len * Math.abs(Math.cos(tilt)));
}

/** extra forward head tilt in 3D, degrees (negative tucks the chin when lying face up) */
const NECK_3D: Record<string, number> = { crab_walk: -40 };

function applyPose(plan: Plan, pose: Pose, ends?: ReturnType<typeof endsAt>) {
  const p: Points = solve(pose, 'side');
  const E = ends ?? { handN: p.handN, handF: p.handF, ankleN: p.ankleN, ankleF: p.ankleF };
  // reset to rest
  body.traverse((o) => {
    if ((o as THREE.Bone).isBone) (o as THREE.Bone).quaternion.copy((o as THREE.Bone).userData.restQ);
  });
  armature.position.set(0, 0, 0);
  body.updateMatrixWorld(true);

  // trunk: turn the pelvis so hip->neck follows the torso angle, side axis kept
  aim('pelvis', dirOf(pose.torso), X);
  // a 2D neck tilted back reads as a strained neck in 3D: allow at most 5 degrees back
  const rel = ((((pose.neck ?? pose.torso) - pose.torso) % 360) + 540) % 360 - 180;
  aim('neck_01', dirOf(pose.torso + Math.min(rel, 5) + (NECK_3D[plan.id] ?? 0)), X);
  // place the body: middle of the hip joints at the 2D hip
  const mid = wpos(B.thigh_r).add(wpos(B.thigh_l)).multiplyScalar(0.5);
  const target = W(p.hip);
  armature.position.add(target.sub(mid));
  armature.position.y += plan.lift;
  body.updateMatrixWorld(true);

  // planted hands and feet stay where the 2D figure puts them; the model's proportions differ, so when
  // one cannot reach its spot, lower the whole body until it can (the other limbs bend to fit)
  const spots: { s: string; arm: boolean; at: V3 }[] = [];
  for (const [s, N] of [['r', true], ['l', false]] as const) {
    const h2 = N ? E.handN : E.handF;
    const ch = contactOf(h2, plan.surf);
    if (ch && ch.kind !== 'bar') spots.push({ s, arm: true, at: v(0, (F - ch.y) * S + WRIST_H, W(h2).z + plan.armShift) });
    const a2 = N ? E.ankleN : E.ankleF;
    const ca = contactOf(a2, plan.surf, 3);
    if (ca) spots.push({ s, arm: false, at: v(0, (F - ca.y) * S + ankleHeight((N ? pose.footN : pose.footF) ?? (N ? pose.legN : pose.legF)[1] + 90), W(a2).z) });
  }
  let drop = 0;
  for (const sp of spots) {
    const root = wpos(B[sp.arm ? `upperarm_${sp.s}` : `thigh_${sp.s}`]);
    const reach = (sp.arm ? rest[`upperarm_${sp.s}`].len + rest[`lowerarm_${sp.s}`].len : rest[`thigh_${sp.s}`].len + rest[`calf_${sp.s}`].len) * 0.985;
    const dz = sp.at.z - root.z;
    if (Math.abs(dz) >= reach) continue;
    drop = Math.max(drop, root.y - sp.at.y - Math.sqrt(reach * reach - dz * dz));
  }
  if (drop > 0) {
    armature.position.y -= drop;
    body.updateMatrixWorld(true);
  }
  const spot = (s: string, arm: boolean) => spots.find((x) => x.s === s && x.arm === arm)?.at;

  const sides = [
    { s: 'r', N: true },
    { s: 'l', N: false },
  ];
  for (const { s, N } of sides) {
    // legs
    const hipJ = wpos(B[`thigh_${s}`]);
    const knee2 = N ? p.kneeN : p.kneeF;
    const ankle2 = N ? p.ankleN : p.ankleF;
    const hip2 = N ? p.hipN : p.hipF;
    const legA = N ? pose.legN : pose.legF;
    const footAt = spot(s, false);
    const [th, sh] = limb(hipJ, rest[`thigh_${s}`].len, rest[`calf_${s}`].len, legA, footAt ? { at: footAt, bend: bendSign(hip2, knee2, ankle2) } : null);
    aim(`thigh_${s}`, th, X);
    aim(`calf_${s}`, sh, X);
    footOnFloor(s, ((N ? pose.footN : pose.footF) ?? legA[1] + 90) - 27);

    // arms
    const shJ = wpos(B[`upperarm_${s}`]);
    const sh2 = N ? p.shoulderN : p.shoulderF;
    const el2 = N ? p.elbowN : p.elbowF;
    const ha2 = N ? p.handN : p.handF;
    const armA = N ? pose.armN : pose.armF;
    const mode = plan.handMode[N ? 'N' : 'F'];
    const handAt = spot(s, true);
    const [ua, fa] = limb(shJ, rest[`upperarm_${s}`].len, rest[`lowerarm_${s}`].len, armA, handAt ? { at: handAt, bend: bendSign(sh2, el2, ha2) } : null);
    const medial = v(s === 'r' ? 1 : -1, 0, 0);
    // planted hands: the palm side of the forearm faces the feet (push-up and crab alike)
    const toFeet = Math.sign(p.ankleN[0] - p.shoulderN[0]) || -1;
    const armRef = mode === 'down' ? v(0, 0, toFeet) : mode === 'grip' ? v(0, 0, 1) : medial;
    aim(`upperarm_${s}`, ua, armRef);
    aim(`lowerarm_${s}`, fa, armRef);
    if (mode === 'down' && handAt) aim(`hand_${s}`, v(0, -0.15, 1), v(0, 0, 0).add(v(0, 1, 0)).multiplyScalar(-1));
    if (mode === 'grip') curl(s, 1.2);
  }
  body.updateMatrixWorld(true);
}

function curl(s: string, amt: number) {
  for (const f of ['index', 'middle', 'ring', 'pinky'])
    for (const k of ['01', '02', '03']) {
      const b = B[`${f}_${k}_${s}`];
      if (b) b.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(v(0, 0, 1), amt * (s === 'r' ? 1 : -1)));
    }
}


function resetPose() {
  body.traverse((o) => {
    if ((o as THREE.Bone).isBone) (o as THREE.Bone).quaternion.copy((o as THREE.Bone).userData.restQ);
  });
  armature.position.set(0, 0, 0);
  body.updateMatrixWorld(true);
}

/** move the whole body so that bone `name` sits at `at` */
function placeBy(name: string, at: V3) {
  body.updateMatrixWorld(true);
  armature.position.add(at.clone().sub(wpos(B[name])));
  body.updateMatrixWorld(true);
}

/** two-bone IK in 3D: directions of the upper and lower bone, the middle joint pushed toward `pole` */
function ik3(root: V3, target: V3, l1: number, l2: number, pole: V3): [V3, V3] {
  const d = target.clone().sub(root);
  const dist = Math.min(d.length(), l1 + l2 - 1e-4);
  const n = d.clone().normalize();
  const a = Math.acos(THREE.MathUtils.clamp((l1 * l1 + dist * dist - l2 * l2) / (2 * l1 * dist), -1, 1));
  const side = pole.clone().sub(n.clone().multiplyScalar(pole.dot(n))).normalize();
  const upper = n.clone().multiplyScalar(Math.cos(a)).addScaledVector(side, Math.sin(a));
  const mid = root.clone().addScaledVector(upper, l1);
  return [upper, root.clone().addScaledVector(n, dist).sub(mid).normalize()];
}

const ease = (x: number) => (1 - Math.cos(Math.PI * THREE.MathUtils.clamp(x, 0, 1))) / 2;

/** aim a foot at 3D angle a (2D convention) and turn it the least that keeps the toes above the floor */
function footOnFloor(s: string, a: number, floorY = 0.012) {
  aim(`foot_${s}`, dirOf(a), X);
  if (wpos(B[`ball_leaf_${s}`]).y >= floorY) return;
  for (let k = 3; k <= 90; k += 3) {
    aim(`foot_${s}`, dirOf(a + k), X);
    if (wpos(B[`ball_leaf_${s}`]).y >= floorY) return;
    aim(`foot_${s}`, dirOf(a - k), X);
    if (wpos(B[`ball_leaf_${s}`]).y >= floorY) return;
  }
}

/**
 * Hands-and-feet shapes posed straight in metres: the hip at `hip`, the trunk at 2D angle `torso`, the
 * ankles at `ankle` (y, z) and the wrists at `wrist` (y, z), both held still; knees bend forward, elbows
 * bend back toward the feet.
 */
function plank(o: { hip: V3; torso: number; neck: number; ankle: [number, number]; wrist: [number, number]; foot: number; floorY?: number }) {
  resetPose();
  aim('pelvis', dirOf(o.torso), X);
  aim('neck_01', dirOf(o.neck), X);
  const mid = wpos(B.thigh_r).add(wpos(B.thigh_l)).multiplyScalar(0.5);
  placeBy('pelvis', wpos(B.pelvis).add(o.hip.clone().sub(mid)));
  for (const s of ['r', 'l']) {
    const hipJ = wpos(B[`thigh_${s}`]);
    const [th, sh] = ik3(hipJ, v(hipJ.x, o.ankle[0], o.ankle[1]), rest[`thigh_${s}`].len, rest[`calf_${s}`].len, v(0, 0.2, 1));
    aim(`thigh_${s}`, th, X);
    aim(`calf_${s}`, sh, X);
    footOnFloor(s, o.foot, o.floorY);
    const shJ = wpos(B[`upperarm_${s}`]);
    const [ua, fa] = ik3(shJ, v(shJ.x, o.wrist[0], o.wrist[1]), rest[`upperarm_${s}`].len, rest[`lowerarm_${s}`].len, v(0, 0.3, -1));
    aim(`upperarm_${s}`, ua, v(0, 0, -1));
    aim(`lowerarm_${s}`, fa, v(0, 0, -1));
    aim(`hand_${s}`, v(0, -0.15, 1), v(0, -1, 0));
  }
}

/** 0 at the keyframe whose torso angle is `low`, 1 at `high`, following the 2D timing */
function phase(id: string, s: number, low: number, high: number) {
  const p = poseAt(FIGURES[id].frames, s);
  return THREE.MathUtils.clamp((p.torso - low) / (high - low), 0, 1);
}

const lerp = THREE.MathUtils.lerp;

/** Exercises whose 2D drawing relies on foreshortening: posed directly in 3D, timed by their 2D keyframes. */
const SPECIAL: Record<string, (s: number) => void> = {
  // pike push-up: hips high, hands and feet still; the head goes down in front of the hands
  pike_pushup: (s) => {
    const u = phase('pike_pushup', s, 48, 73); // 1 = arms straight, 0 = head down
    plank({
      hip: v(0, lerp(0.73, 0.85, u), lerp(-0.15, -0.25, u)),
      torso: lerp(37, 50, u),
      neck: lerp(25, 40, u),
      ankle: [0.12, -0.85],
      wrist: [WRIST_H, 0.2],
      foot: 60,
    });
  },
  // the same with the feet on a box: the trunk close to upright, the head goes down to the floor
  elevated_pike_pushup: (s) => {
    const u = phase('elevated_pike_pushup', s, 20, 28);
    const top = (F - 88) * S;
    plank({
      hip: v(0, lerp(0.85, 0.98, u), lerp(-0.2, -0.25, u)),
      torso: lerp(10, 20, u),
      neck: lerp(5, 15, u),
      ankle: [top + 0.12, -1.04],
      wrist: [WRIST_H, 0.0],
      foot: 60,
      floorY: top + 0.012,
    });
  },
  // standing, arms out to the sides, small circles
  arm_circles: (s) => {
    resetPose();
    const loop = loopSeconds(FIGURES.arm_circles.frames);
    const phi = (2 * Math.PI * s) / loop;
    const r = (14 * Math.PI) / 180;
    for (const [side, sg] of [['r', -1], ['l', 1]] as const) {
      const ring = v(0, Math.sin(phi), Math.cos(phi) * sg * -1).multiplyScalar(Math.sin(r));
      const dir = v(sg * Math.cos(r), 0, 0).add(ring);
      aim(`upperarm_${side}`, dir, v(0, -1, 0));
      aim(`lowerarm_${side}`, dir, v(0, -1, 0));
      aim(`thigh_${side}`, v(sg * 0.06, -1, 0), X);
      aim(`calf_${side}`, v(sg * 0.03, -1, -0.02), X);
      aim(`foot_${side}`, v(0, -0.45, 0.89), X);
    }
    placeBy('ball_r', v(wpos(B.ball_r).x, 0.015, wpos(B.ball_r).z));
  },
  // push-up with wide hands: the body moves toward one hand, that arm bends, the other stays long
  archer_pushup: (s) => {
    resetPose();
    const p = poseAt(FIGURES.archer_pushup.frames, s);
    const shift = (p.hip[0] - 100) / 12; // -1 .. 1
    const down = (p.hip[1] - 92 + 10) / 18; // 0 top .. 1 low
    const shoulderH = 0.6 - 0.3 * down;
    const shoulders = v(shift * 0.24, shoulderH, 0);
    // a straight body from the shoulders to the ankles, the balls of the feet on the floor
    const L = rest.pelvis.len + rest.thigh_r.len + rest.calf_r.len + 0.06;
    const dh = shoulderH - 0.17;
    const ankles = v(0, 0.17, -Math.sqrt(L * L - dh * dh));
    const dir = shoulders.clone().sub(ankles).normalize();
    aim('pelvis', dir, X);
    aim('neck_01', dir.clone().add(v(0, 0.25, 0)), X);
    for (const side of ['r', 'l']) {
      aim(`thigh_${side}`, dir.clone().negate(), X);
      aim(`calf_${side}`, dir.clone().negate(), X);
      aim(`foot_${side}`, v(0, -1, 0.15), X);
    }
    body.updateMatrixWorld(true);
    const mid = wpos(B.upperarm_r).add(wpos(B.upperarm_l)).multiplyScalar(0.5);
    placeBy('pelvis', wpos(B.pelvis).add(shoulders.clone().sub(mid)));
    for (const [side, sg] of [['r', -1], ['l', 1]] as const) {
      const root = wpos(B[`upperarm_${side}`]);
      const hand = v(sg * 0.62, 0.035, 0.04);
      const [ua, fa] = ik3(root, hand, rest[`upperarm_${side}`].len, rest[`lowerarm_${side}`].len + 0.04, v(sg, 0.2, -1));
      aim(`upperarm_${side}`, ua, v(0, 0, -1));
      aim(`lowerarm_${side}`, fa, v(0, 0, -1));
      aim(`hand_${side}`, v(-sg * 0.25, -0.1, 1), v(0, -1, 0));
    }
  },
  // lying on the left side, knees bent, the top arm opens over to the other side, chest following
  open_book: (s) => {
    resetPose();
    const t = book(s);
    const front = v(-1, 0, 0);
    const up = v(0, 1, 0);
    aim('pelvis', v(0, 0, 1), v(0, -1, 0));
    // the chest turns with the top arm, the hips stay stacked
    for (const [n, k] of [['spine_02', 0.25], ['spine_03', 0.35]] as const) {
      B[n].quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(v(0, 1, 0), TWIST * k * t));
      B[n].updateMatrixWorld(true);
    }
    const look = front.clone().multiplyScalar(Math.cos(t * 0.8)).addScaledVector(up, Math.sin(t * 0.8));
    aim('neck_01', v(0, 0, 1).add(look.multiplyScalar(0.25)), v(0, -1, 0));
    for (const side of ['r', 'l']) {
      aim(`thigh_${side}`, front.clone().add(v(0, 0, 0.15)), v(0, -1, 0));
      aim(`calf_${side}`, v(0, 0, -1), v(0, -1, 0));
      aim(`foot_${side}`, v(-0.2, 0, -1).add(v(0.9, 0, 0)), v(0, -1, 0));
    }
    // bottom arm straight forward on the floor
    aim('upperarm_l', front.clone().add(v(0, 0, 0.1)), v(0, -1, 0));
    aim('lowerarm_l', front.clone().add(v(0, 0, 0.1)), v(0, -1, 0));
    const arm = front.clone().multiplyScalar(Math.cos(t)).addScaledVector(up, Math.sin(t));
    aim('upperarm_r', arm.clone().add(v(0, 0, 0.05)), v(0, 0, 1));
    aim('lowerarm_r', arm.clone().add(v(0, 0, 0.05)), v(0, 0, 1));
    body.updateMatrixWorld(true);
    // lie on the floor: lowest point of hips and shoulder at body thickness
    placeBy('pelvis', wpos(B.pelvis).add(v(0, 0.15 - wpos(B.pelvis).y, 0)));
  },
};

let TWIST = 1;

/** open book: top-arm angle over the loop (0 = forward, PI = open behind), same loop length as 2D */
function book(s: number) {
  const total = loopSeconds(FIGURES.open_book.frames);
  const t = (s % total) * (5.7 / total);
  if (t < 1.0) return 0;
  if (t < 3.0) return Math.PI * ease((t - 1.0) / 2.0);
  if (t < 4.0) return Math.PI;
  return Math.PI * (1 - ease((t - 4.0) / 1.7));
}

/** lowest point of the body over the loop, to keep it on the floor */
function lowest() {
  let m = Infinity;
  for (const n of ['ball_leaf_r', 'ball_leaf_l', 'foot_r', 'foot_l', 'calf_r', 'calf_l', 'pelvis', 'spine_02', 'Head', 'hand_r', 'hand_l']) {
    const pad = n.startsWith('ball') ? 0.0 : n.startsWith('foot') ? ANKLE_H - 0.01 : n === 'Head' ? 0.1 : n.startsWith('hand') ? 0.03 : 0.08;
    m = Math.min(m, wpos(B[n]).y - pad);
  }
  return m;
}

// ------------------------------------------------------------------------------------------------
// scene

let renderer: THREE.WebGLRenderer;
let scene: THREE.Scene;
let camera: THREE.PerspectiveCamera;
let cur: { plan: Plan; fps: number; n: number } | null = null;
const propMeshes: THREE.Object3D[] = [];
let band: { from: V3; mesh: THREE.Mesh } | null = null;

function radialFade() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d')!;
  const grd = g.createRadialGradient(128, 128, 10, 128, 128, 128);
  grd.addColorStop(0, '#fff');
  grd.addColorStop(0.45, '#888');
  grd.addColorStop(0.8, '#222');
  grd.addColorStop(1, '#000');
  g.fillStyle = grd;
  g.fillRect(0, 0, 256, 256);
  return new THREE.CanvasTexture(c);
}

const mat = (color: number, rough = 0.6) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0.05 });

export async function setup(o: { id: string; w: number; h: number; yaw: number; pitch: number }) {
  const f = FIGURES[o.id];
  const canvas = document.createElement('canvas');
  canvas.width = o.w;
  canvas.height = o.h;
  document.body.appendChild(canvas);
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.VSMShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  scene = new THREE.Scene();
  scene.background = new THREE.Color(BG);
  // soft image-based light for believable skin, plus a key, a fill and a warm rim
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.45;
  scene.add(new THREE.HemisphereLight(0xdfe6ff, 0x20232b, 0.55));
  const fill = new THREE.DirectionalLight(0xcfd8ff, 0.6);
  fill.position.set(-3, 1.5, -1);
  scene.add(fill);
  const key = new THREE.DirectionalLight(0xffffff, 2.4);
  key.position.set(-2.5, 4.5, 2.5);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -2.5, right: 2.5, top: 2.5, bottom: -2.5 });
  key.shadow.radius = 10;
  key.shadow.blurSamples = 16;
  key.shadow.bias = -0.0005;
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xff9a6b, 1.3);
  rim.position.set(2.5, 2.5, -3);
  scene.add(rim);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(3.4, 64), new THREE.MeshStandardMaterial({ color: 0x283043, roughness: 0.95, transparent: true, alphaMap: radialFade() }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  await loadBody(scene);
  body.traverse((o) => {
    if ((o as THREE.Bone).isBone) o.userData.restQ = (o as THREE.Bone).quaternion.clone();
  });

  const plan = planFor(o.id);
  // hands are placed relative to the model's shoulders, measured once on the first keyframe
  if (!SPECIAL[o.id]) {
    applyPose(plan, f.frames[0].pose);
    plan.armShift = wpos(B.upperarm_r).z - W(solve(f.frames[0].pose, 'side').shoulderN).z;
  }
  const fps = 30;
  const n = Math.max(1, Math.round(loopSeconds(f.frames) * fps));

  // bar: hang the body so straight arms reach it
  const bar = f.props.find((p) => p.kind === 'bar');
  if (bar && bar.kind === 'bar') {
    applyPose(plan, f.frames[0].pose);
    const hand = wpos(B.hand_r);
    const want = (F - bar.y) * S - 0.03;
    plan.lift = want - hand.y;
  }
  // floor: nothing may go through it
  let low = Infinity;
  for (let i = 0; i < n; i += 2) {
    poseTime(plan, i / fps);
    low = Math.min(low, lowest());
  }
  // exercises posed directly in 3D place themselves on the floor
  if (low < 0 && !bar && !SPECIAL[o.id]) plan.lift -= low;

  // props
  for (const p of f.props) {
    if (p.kind === 'wall') {
      const m = new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.6, 0.06), mat(0x343b4a, 0.8));
      m.position.set(0, 0.8, (p.x - 100) * S - 0.03 - 0.02);
      m.receiveShadow = true;
      propMeshes.push(m);
    } else if (p.kind === 'box') {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.6, p.h * S, p.w * S), mat(0x343b4a, 0.8));
      m.position.set(0, (p.h * S) / 2, (p.x + p.w / 2 - 100) * S);
      m.castShadow = m.receiveShadow = true;
      propMeshes.push(m);
    } else if (p.kind === 'bar') {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 1.1, 16), mat(0xa8b0bd, 0.3));
      m.rotation.z = Math.PI / 2;
      applyPose(plan, f.frames[0].pose);
      const h = wpos(B.hand_r).add(wpos(B.hand_l)).multiplyScalar(0.5);
      m.position.set(0, (F - p.y) * S, h.z);
      m.castShadow = true;
      propMeshes.push(m);
    } else if (p.kind === 'anchor') {
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.03, 16, 12), mat(0xa8b0bd, 0.3));
      m.position.copy(W([p.x, p.y]));
      m.position.y += plan.lift;
      propMeshes.push(m);
      band = { from: m.position.clone(), mesh: new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 1, 10), mat(0x3fae6e, 0.5)) };
      band.mesh.castShadow = true;
      scene.add(band.mesh);
    }
  }
  for (const m of propMeshes) scene.add(m);

  // camera: fit every pose of the loop
  const pts: V3[] = [];
  for (let i = 0; i < n; i += 3) {
    poseTime(plan, i / fps);
    for (const k of ['Head', 'hand_r', 'hand_l', 'ball_leaf_r', 'ball_leaf_l', 'pelvis', 'calf_r', 'calf_l', 'lowerarm_r', 'lowerarm_l', 'neck_01']) pts.push(wpos(B[k]));
  }
  for (const m of propMeshes) {
    const bb = new THREE.Box3().setFromObject(m);
    pts.push(bb.min, bb.max);
  }
  const box = new THREE.Box3().setFromPoints(pts);
  box.min.add(v(-0.2, -0.05, -0.15));
  box.max.add(v(0.2, 0.14, 0.15));
  const center = box.getCenter(v());
  const corners: V3[] = [];
  for (const x of [box.min.x, box.max.x]) for (const y of [box.min.y, box.max.y]) for (const z of [box.min.z, box.max.z]) corners.push(v(x, y, z));
  camera = new THREE.PerspectiveCamera(28, o.w / o.h, 0.05, 50);
  const yaw = (o.yaw * Math.PI) / 180;
  const dir = v(-Math.cos(yaw), Math.tan((o.pitch * Math.PI) / 180), Math.sin(yaw)).normalize();
  let dist = 6;
  for (let k = 0; k < 5; k++) {
    camera.position.copy(center).addScaledVector(dir, dist);
    camera.lookAt(center);
    camera.updateMatrixWorld();
    let m = 0;
    for (const c of corners) {
      const q = c.clone().project(camera);
      m = Math.max(m, Math.abs(q.x) / 0.95, Math.abs(q.y) / 0.92);
    }
    dist *= m;
  }
  floor.position.set(center.x, 0, center.z);
  key.target.position.copy(center);
  scene.add(key.target);
  cur = { plan, fps, n };
  return { frames: n, seconds: loopSeconds(f.frames), lift: plan.lift, low };
}

function poseTime(plan: Plan, sec: number) {
  const sp = SPECIAL[plan.id];
  if (sp) {
    sp(sec);
    armature.position.y += plan.lift;
    body.updateMatrixWorld(true);
  } else applyPose(plan, poseAt(FIGURES[plan.id].frames, sec), endsAt(FIGURES[plan.id].frames, sec));
}

export function frame(i: number): string {
  poseTime(cur!.plan, i / cur!.fps);
  if (band) {
    // the band runs from the anchor to the middle of the two hands
    const to = wpos(B.middle_01_r).add(wpos(B.middle_01_l)).multiplyScalar(0.5);
    const d = to.clone().sub(band.from);
    band.mesh.position.copy(band.from).addScaledVector(d, 0.5);
    band.mesh.quaternion.setFromUnitVectors(v(0, 1, 0), d.clone().normalize());
    band.mesh.scale.set(1, d.length(), 1);
  }
  renderer.render(scene, camera);
  return renderer.domElement.toDataURL('image/png');
}

(window as unknown as { hf: unknown }).hf = { setup, frame };

export function debug(i: number) {
  poseTime(cur!.plan, i / cur!.fps);
  const o: Record<string, number[]> = {};
  for (const k of ['pelvis', 'thigh_r', 'calf_r', 'foot_r', 'ball_r', 'ball_leaf_r', 'upperarm_r', 'upperarm_l', 'hand_r', 'neck_01', 'spine_02', 'Head']) o[k] = wpos(B[k]).toArray().map((x) => +x.toFixed(3));
  return { o, S, ANKLE_H, rest: Object.fromEntries(Object.entries(rest).map(([k, r]) => [k, { dir: r.dir.toArray().map((x) => +x.toFixed(2)), len: +r.len.toFixed(3) }])) };
}
(window as unknown as { hf: { debug?: unknown } }).hf.debug = debug;

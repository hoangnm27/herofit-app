import { solve, STAGE, type Bone, type FigureAnimation, type Keyframe, type Pose } from './skeleton';

/*
 * Hand-written keyframes for the exercises that have no licence-safe video or photo.
 * Poses are built from a body position (hip, torso, neck) plus targets for the hands and feet;
 * a two-bone solver turns each target into limb angles, so a planted hand or foot stays put.
 * Angles: 0 = down, 90 = forward (screen right), 180 = up, -90 = backward.
 */

const F = STAGE.floor;
type XY = [number, number];
/** a limb as two angles, or as a target the end should reach, bending one way (1) or the other (-1) */
type Limb = [number, number] | { to: XY; bend: 1 | -1 };

interface Spec {
  hip: XY;
  torso: number;
  neck?: number;
  armN: Limb;
  armF: Limb;
  legN: Limb;
  legF: Limb;
  footN?: number;
  footF?: number;
  len?: Partial<Record<Bone, number>>;
  band?: XY;
}

const deg = (r: number) => (r * 180) / Math.PI;
/** angle of the vector (dx, dy) in the figure's convention */
const angleOf = (dx: number, dy: number) => deg(Math.atan2(dx, dy));

/** Two-bone solver: angles that put the end of a limb at `to`, or as close as the limb reaches. */
function reach(from: XY, to: XY, l1: number, l2: number, bend: 1 | -1): [number, number] {
  const dx = to[0] - from[0];
  const dy = to[1] - from[1];
  const d = Math.min(Math.hypot(dx, dy), l1 + l2 - 0.001);
  const base = angleOf(dx, dy);
  const a = deg(Math.acos(Math.max(-1, Math.min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d)))));
  const upper = base + bend * a;
  const r = (upper * Math.PI) / 180;
  const mid: XY = [from[0] + Math.sin(r) * l1, from[1] + Math.cos(r) * l1];
  return [upper, angleOf(to[0] - mid[0], to[1] - mid[1])];
}

function pose(view: 'side' | 'front', s: Spec): Pose {
  const draft: Pose = {
    hip: s.hip,
    torso: s.torso,
    neck: s.neck,
    armN: [0, 0],
    armF: [0, 0],
    legN: [0, 0],
    legF: [0, 0],
    footN: s.footN,
    footF: s.footF,
    len: s.len,
    band: s.band,
  };
  const p = solve(draft, view);
  const L = (b: Bone, base: number) => base * (s.len?.[b] ?? 1);
  const limb = (l: Limb, from: XY, b1: Bone, b2: Bone, base1: number, base2: number): [number, number] =>
    Array.isArray(l) ? l : reach(from, l.to, L(b1, base1), L(b2, base2), l.bend);
  return {
    ...draft,
    armN: limb(s.armN, p.shoulderN, 'upperArmN', 'foreArmN', 14, 13),
    armF: limb(s.armF, p.shoulderF, 'upperArmF', 'foreArmF', 14, 13),
    legN: limb(s.legN, p.hipN, 'thighN', 'shinN', 20, 20),
    legF: limb(s.legF, p.hipF, 'thighF', 'shinF', 20, 20),
  };
}

const kf = (p: Pose, move: number, hold = 0): Keyframe => ({ pose: p, move, hold });
const side = (s: Spec) => pose('side', s);
const front = (s: Spec) => pose('front', s);

// ---------------------------------------------------------------------------------------------

const pikeTop = side({ hip: [80, 74], torso: 73, armN: { to: [118, F], bend: -1 }, armF: { to: [120, F], bend: -1 }, legN: { to: [63, F], bend: 1 }, legF: { to: [65, F], bend: 1 }, footN: 95, footF: 95 });
const pikeLow = side({ hip: [83, 72], torso: 48, neck: 38, armN: { to: [118, F], bend: -1 }, armF: { to: [120, F], bend: -1 }, legN: { to: [63, F], bend: 1 }, legF: { to: [65, F], bend: 1 }, footN: 95, footF: 95 });

const BOX = { x: 40, y: 88, w: 32, h: 22 };
const elevTop = side({ hip: [86, 56], torso: 28, armN: { to: [108, F], bend: -1 }, armF: { to: [110, F], bend: -1 }, legN: { to: [62, BOX.y], bend: 1 }, legF: { to: [64, BOX.y], bend: 1 }, footN: 95, footF: 95 });
const elevLow = side({ hip: [86, 62], torso: 20, neck: 8, armN: { to: [108, F], bend: -1 }, armF: { to: [110, F], bend: -1 }, legN: { to: [62, BOX.y], bend: 1 }, legF: { to: [64, BOX.y], bend: 1 }, footN: 95, footF: 95 });

const BAR_Y = 6;
const hang = (sway: number) =>
  side({ hip: [100 + sway, 61], torso: 180 - sway * 0.6, armN: { to: [99, BAR_Y], bend: 1 }, armF: { to: [101, BAR_Y], bend: 1 }, legN: [-sway * 0.6 + 2, 4], legF: [-sway * 0.6 - 2, 2], footN: 30, footF: 30 });

const WALL = 60;
const wallUp = side({ hip: [67, 75], torso: 180, armN: [5, 5], armF: [0, 0], legN: { to: [88, F], bend: 1 }, legF: { to: [86, F], bend: 1 } });
const wallSit = side({ hip: [67, 90], torso: 180, armN: [90, 90], armF: [85, 85], legN: { to: [88, F], bend: 1 }, legF: { to: [86, F], bend: 1 } });

// lying on the back: head to the left, hips to the right
const BACK_Y = 103;
const bugBase = { hip: [115, BACK_Y] as XY, torso: -90, neck: -95 };
const bugRest = side({ ...bugBase, armN: [180, 180], armF: [178, 178], legN: [180, 90], legF: [178, 88] });
const bugNear = side({ ...bugBase, armN: [-100, -100], armF: [178, 178], legN: [180, 90], legF: [110, 108] });
const bugFar = side({ ...bugBase, armN: [180, 180], armF: [-100, -100], legN: [110, 108], legF: [178, 88] });

const flat = side({ hip: [112, BACK_Y], torso: -90, neck: -90, armN: [-90, -90], armF: [-92, -92], legN: [90, 90], legF: [92, 92] });
const hollow = side({ hip: [112, BACK_Y], torso: -108, neck: -115, armN: [-112, -112], armF: [-110, -110], legN: [116, 116], legF: [114, 114] });

const bear = (nh: number, fh: number, nf: number, ff: number, lift: 'n' | 'f' | null) =>
  side({
    hip: [80, 85],
    torso: 90,
    neck: 75,
    armN: { to: [112 + nh, lift === 'n' ? F - 5 : F], bend: -1 },
    armF: { to: [112 + fh, lift === 'f' ? F - 5 : F], bend: -1 },
    legN: { to: [60 + nf, lift === 'f' ? F - 5 : F - 1], bend: 1 },
    legF: { to: [60 + ff, lift === 'n' ? F - 5 : F - 1], bend: 1 },
    footN: 75,
    footF: 75,
  });

const crab = (nh: number, fh: number, nf: number, ff: number, lift: 'n' | 'f' | null) =>
  side({
    hip: [100, 94],
    torso: -118,
    neck: -100,
    armN: { to: [70 + nh, lift === 'n' ? F - 5 : F], bend: 1 },
    armF: { to: [72 + fh, lift === 'f' ? F - 5 : F], bend: 1 },
    legN: { to: [124 + nf, lift === 'f' ? F - 5 : F - 1], bend: 1 },
    legF: { to: [122 + ff, lift === 'n' ? F - 5 : F - 1], bend: 1 },
  });

const frogLow = side({ hip: [76, 90], torso: 128, neck: 115, armN: { to: [104, F - 1], bend: 1 }, armF: { to: [102, F - 1], bend: 1 }, legN: { to: [94, F - 1], bend: 1 }, legF: { to: [92, F - 1], bend: 1 } });
const frogAir = side({ hip: [92, 56], torso: 168, neck: 165, armN: [160, 165], armF: [158, 163], legN: [-12, -8], legF: [-15, -10], footN: 20, footF: 20 });

const stand = (armN: number, armF: number) =>
  front({ hip: [100, 70], torso: 180, armN: [armN, armN], armF: [armF, armF], legN: [-5, -3], legF: [5, 3], footN: -60, footF: 60 });

// side-lying, seen from above: spine along x, head left, knees bent toward the bottom of the screen
const book = (angle: number, len: number) =>
  side({
    hip: [128, 60],
    torso: -90,
    neck: -90,
    armN: [angle, angle],
    armF: [2, 2],
    legN: [0, 90],
    legF: [4, 92],
    footN: 90,
    footF: 92,
    len: { upperArmN: len, foreArmN: len },
  });

// facing the camera in a push-up: torso and legs point at the camera, so they are drawn short
const ARCHER_LEN = { torso: 0.25, thighN: 0, shinN: 0, thighF: 0, shinF: 0, footN: 0, footF: 0 };
const archer = (shift: number, depth: number) =>
  front({
    hip: [100 + shift, 92 + depth],
    torso: 180,
    neck: 180,
    armN: { to: [76, F], bend: -1 },
    armF: { to: [124, F], bend: 1 },
    legN: [0, 0],
    legF: [0, 0],
    len: ARCHER_LEN,
  });

const ANCHOR: XY = [128, 14];
const kneel = (hands: XY, band = true) =>
  side({
    hip: [100, 88],
    torso: 183,
    armN: { to: hands, bend: -1 },
    armF: { to: [hands[0] - 2, hands[1] + 1], bend: -1 },
    legN: { to: [80, F - 2], bend: 1 },
    legF: { to: [78, F - 2], bend: 1 },
    footN: -100,
    footF: -100,
    band: band ? ANCHOR : undefined,
  });

const floor = { kind: 'floor' } as const;

/** Figure animation by exercise id. */
export const FIGURES: Record<string, FigureAnimation> = {
  pike_pushup: {
    view: 'side',
    props: [floor],
    caption: 'Hông cao, hạ đầu xuống sàn phía trước hai tay, khuỷu hướng ra sau.',
    frames: [kf(pikeTop, 1.0, 0.4), kf(pikeLow, 1.3, 0.2)],
  },
  elevated_pike_pushup: {
    view: 'side',
    props: [floor, { kind: 'box', ...BOX }],
    caption: 'Chân trên ghế hoặc bậc, thân gần thẳng đứng, hạ đầu xuống sàn.',
    frames: [kf(elevTop, 1.0, 0.4), kf(elevLow, 1.3, 0.2)],
  },
  dead_hang: {
    view: 'side',
    props: [floor, { kind: 'bar', y: BAR_Y, x1: 70, x2: 130 }],
    caption: 'Treo người trên xà, tay thẳng, vai hơi kéo xuống, thở đều.',
    frames: [kf(hang(0), 1.2, 0.6), kf(hang(2), 1.6), kf(hang(-2), 1.6)],
  },
  wall_sit: {
    view: 'side',
    props: [floor, { kind: 'wall', x: WALL }],
    caption: 'Lưng áp tường, trượt xuống đến khi đùi song song sàn rồi giữ.',
    frames: [kf(wallUp, 1.0, 0.5), kf(wallSit, 1.6, 3.0)],
  },
  dead_bug: {
    view: 'side',
    props: [floor],
    caption: 'Lưng dưới áp sàn. Duỗi tay và chân đối diện, về giữa, đổi bên.',
    frames: [kf(bugRest, 1.0, 0.4), kf(bugNear, 1.4, 0.5), kf(bugRest, 1.2, 0.4), kf(bugFar, 1.4, 0.5)],
  },
  hollow_hold: {
    view: 'side',
    props: [floor],
    caption: 'Lưng dưới áp sàn, nâng vai và chân thành hình lòng thuyền rồi giữ.',
    frames: [kf(flat, 1.2, 0.8), kf(hollow, 1.6, 3.5)],
  },
  bear_crawl: {
    view: 'side',
    props: [floor],
    caption: 'Gối cách sàn vài cm, lưng phẳng. Tay và chân đối diện bước cùng lúc.',
    frames: [
      kf(bear(0, 0, 0, 0, null), 0.6),
      kf(bear(8, 0, 0, 8, 'n'), 0.5),
      kf(bear(8, 0, 0, 8, null), 0.2),
      kf(bear(0, 0, 0, 0, null), 0.6),
      kf(bear(0, 8, 8, 0, 'f'), 0.5),
      kf(bear(0, 8, 8, 0, null), 0.2),
    ],
  },
  crab_walk: {
    view: 'side',
    props: [floor],
    caption: 'Ngửa người, chống tay sau lưng, nâng hông. Tay và chân đối diện bước cùng lúc.',
    frames: [
      kf(crab(0, 0, 0, 0, null), 0.6),
      kf(crab(-8, 0, 0, -8, 'n'), 0.5),
      kf(crab(-8, 0, 0, -8, null), 0.2),
      kf(crab(0, 0, 0, 0, null), 0.6),
      kf(crab(0, -8, -8, 0, 'f'), 0.5),
      kf(crab(0, -8, -8, 0, null), 0.2),
    ],
  },
  frog_jump: {
    view: 'side',
    props: [floor],
    caption: 'Ngồi xổm sâu, tay chạm sàn, bật lên và ra trước, tiếp đất nhẹ về tư thế ngồi.',
    frames: [kf(frogLow, 0.8, 0.6), kf(frogAir, 0.35, 0.1), kf(frogLow, 0.45, 0.4)],
  },
  arm_circles: {
    view: 'front',
    props: [floor],
    caption: 'Nhìn từ phía trước. Tay dang ngang, xoay những vòng nhỏ, đổi chiều sau mỗi nửa hiệp.',
    frames: [kf(stand(-90, 90), 0.25), kf(stand(-80, 80), 0.25), kf(stand(-90, 90), 0.25), kf(stand(-100, 100), 0.25)],
  },
  open_book: {
    view: 'side',
    props: [],
    caption: 'Nhìn từ trên xuống. Nằm nghiêng, gối co. Tay trên mở ra sau như mở sách, mắt nhìn theo tay.',
    frames: [kf(book(0, 1), 1.0, 0.6), kf(book(0, 0.12), 1.0), kf(book(180, 0.12), 0.05), kf(book(180, 1), 1.0, 1.0), kf(book(180, 0.12), 1.0), kf(book(0, 0.12), 0.05)],
  },
  archer_pushup: {
    view: 'front',
    props: [floor],
    caption: 'Nhìn từ phía trước. Hai tay rộng, hạ người về một tay, tay kia gần thẳng, đổi bên.',
    frames: [kf(archer(0, -10), 0.9, 0.3), kf(archer(-12, 8), 1.2, 0.3), kf(archer(0, -10), 1.1, 0.3), kf(archer(12, 8), 1.2, 0.3)],
  },
  band_lat_pulldown: {
    view: 'side',
    props: [floor, { kind: 'anchor', x: ANCHOR[0], y: ANCHOR[1] }],
    caption: 'Dây neo cao phía trước. Kéo khuỷu xuống sát sườn, ép bả vai, rồi duỗi tay chậm.',
    frames: [kf(kneel([114, 36]), 1.0, 0.3), kf(kneel([108, 60]), 1.2, 0.5)],
  },
};

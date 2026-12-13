import { useIsFocused } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { View, type LayoutChangeEvent } from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useDerivedValue,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';

import { C } from '../theme';
import { HEAD_R, loopSeconds, poseAt, solve, STAGE, type FigureAnimation, type Points, type Prop } from './skeleton';

type Key = Exclude<keyof Points, 'band'>;

/** Bones drawn back to front: far limbs first, in a softer tone, so the near side reads on top. */
const FAR: [Key, Key][] = [
  ['shoulderF', 'elbowF'],
  ['elbowF', 'handF'],
  ['hipF', 'kneeF'],
  ['kneeF', 'ankleF'],
  ['ankleF', 'toeF'],
];
const BODY: [Key, Key][] = [
  ['hip', 'neck'],
  ['shoulderN', 'shoulderF'],
  ['hipN', 'hipF'],
];
const NEAR: [Key, Key][] = [
  ['hipN', 'kneeN'],
  ['kneeN', 'ankleN'],
  ['ankleN', 'toeN'],
  ['shoulderN', 'elbowN'],
  ['elbowN', 'handN'],
];

const FAR_COLOR = '#F4A36F';
const LIMB = 4.5;
const TORSO = 6.5;

interface Frame {
  scale: number;
  ox: number;
  oy: number;
}

/** Area the figure and its props use over a whole loop, so the drawing can fill the box. */
function bounds(anim: FigureAnimation) {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  const add = (x: number, y: number, r = 0) => {
    x0 = Math.min(x0, x - r);
    y0 = Math.min(y0, y - r);
    x1 = Math.max(x1, x + r);
    y1 = Math.max(y1, y + r);
  };
  const total = loopSeconds(anim.frames);
  for (let i = 0; i < 48; i++) {
    const p = solve(poseAt(anim.frames, (total * i) / 48), anim.view);
    for (const [k, v] of Object.entries(p)) if (v) add(v[0], v[1], k === 'head' ? HEAD_R : LIMB);
  }
  for (const pr of anim.props) {
    if (pr.kind === 'floor') add(x0, STAGE.floor + 2);
    if (pr.kind === 'wall') add(pr.x - 2, STAGE.floor);
    if (pr.kind === 'bar') {
      add(pr.x1, pr.y - 2);
      add(pr.x2, pr.y + 2);
    }
    if (pr.kind === 'box') {
      add(pr.x, pr.y);
      add(pr.x + pr.w, pr.y + pr.h);
    }
    if (pr.kind === 'anchor') add(pr.x, pr.y, 3);
  }
  const pad = 6;
  return { x: x0 - pad, y: y0 - pad, w: x1 - x0 + pad * 2, h: y1 - y0 + pad * 2 };
}

/** Height in stage units that a pose may fill at most, so compact poses keep a body's size. */
const STANDING_HEIGHT = 80;

/** Longest bone (torso, 30 units) plus its rounded ends; shorter bones scale this width down. */
const BASE_LEN = 30 + TORSO;

/**
 * One bone. Only transforms change from frame to frame (no width, left or top), so moving it needs no
 * layout pass: the view keeps a fixed size and is moved, turned and scaled to length.
 */
function Bone({ pts, a, b, width, color, f }: { pts: SharedValue<Points>; a: Key; b: Key; width: number; color: string; f: Frame }) {
  const t = width * f.scale;
  const base = BASE_LEN * f.scale;
  const style = useAnimatedStyle(() => {
    const p = pts.value[a];
    const q = pts.value[b];
    const dx = (q[0] - p[0]) * f.scale;
    const dy = (q[1] - p[1]) * f.scale;
    const len = Math.sqrt(dx * dx + dy * dy);
    return {
      opacity: len < 0.5 ? 0 : 1,
      transform: [
        { translateX: ((p[0] + q[0]) / 2) * f.scale + f.ox - base / 2 },
        { translateY: ((p[1] + q[1]) / 2) * f.scale + f.oy - t / 2 },
        { rotate: `${Math.atan2(dy, dx)}rad` },
        { scaleX: (len + t) / base },
      ],
    };
  });
  return <Animated.View style={[{ position: 'absolute', left: 0, top: 0, width: base, height: t, borderRadius: t / 2, backgroundColor: color }, style]} />;
}

function Head({ pts, f }: { pts: SharedValue<Points>; f: Frame }) {
  const r = HEAD_R * f.scale;
  const style = useAnimatedStyle(() => ({
    transform: [{ translateX: pts.value.head[0] * f.scale + f.ox - r }, { translateY: pts.value.head[1] * f.scale + f.oy - r }],
  }));
  return <Animated.View style={[{ position: 'absolute', left: 0, top: 0, width: r * 2, height: r * 2, borderRadius: r, backgroundColor: C.accent }, style]} />;
}

function Band({ pts, f }: { pts: SharedValue<Points>; f: Frame }) {
  const base = 100 * f.scale;
  const style = useAnimatedStyle(() => {
    const p = pts.value.band;
    if (!p) return { opacity: 0 };
    const q = pts.value.handN;
    const dx = (q[0] - p[0]) * f.scale;
    const dy = (q[1] - p[1]) * f.scale;
    const len = Math.sqrt(dx * dx + dy * dy);
    return {
      opacity: 1,
      transform: [
        { translateX: ((p[0] + q[0]) / 2) * f.scale + f.ox - base / 2 },
        { translateY: ((p[1] + q[1]) / 2) * f.scale + f.oy - 1 },
        { rotate: `${Math.atan2(dy, dx)}rad` },
        { scaleX: len / base },
      ],
    };
  });
  return <Animated.View style={[{ position: 'absolute', left: 0, top: 0, width: base, height: 2, backgroundColor: C.good }, style]} />;
}

function PropView({ prop, f, width }: { prop: Prop; f: Frame; width: number }) {
  const line = C.faint;
  const X = (x: number) => x * f.scale + f.ox;
  const Y = (y: number) => y * f.scale + f.oy;
  switch (prop.kind) {
    case 'floor':
      return <View style={{ position: 'absolute', left: 0, width, top: Y(STAGE.floor) + 1, height: 2, backgroundColor: line }} />;
    case 'wall':
      return <View style={{ position: 'absolute', left: X(prop.x) - 3, width: 3, top: 0, height: Y(STAGE.floor) + 2, backgroundColor: line }} />;
    case 'bar':
      return <View style={{ position: 'absolute', left: X(prop.x1), width: (prop.x2 - prop.x1) * f.scale, top: Y(prop.y) - 2, height: 3, borderRadius: 2, backgroundColor: line }} />;
    case 'box':
      return <View style={{ position: 'absolute', left: X(prop.x), top: Y(prop.y), width: prop.w * f.scale, height: prop.h * f.scale, borderWidth: 2, borderColor: line, borderRadius: 3 }} />;
    case 'anchor':
      return <View style={{ position: 'absolute', left: X(prop.x) - 4, top: Y(prop.y) - 4, width: 8, height: 8, borderRadius: 4, backgroundColor: line }} />;
  }
}

/**
 * Looping animated figure. Runs on the UI thread (one shared clock, poses solved in a worklet), so it
 * costs no React renders. With "reduce motion" on, it shows the first pose still.
 */
export function FigureView({ anim }: { anim: FigureAnimation }) {
  const [size, setSize] = useState<{ w: number; h: number }>();
  const box = useMemo(() => bounds(anim), [anim]);
  const total = useMemo(() => loopSeconds(anim.frames), [anim]);
  const reduced = useReducedMotion();
  // a screen under another one in the stack keeps its views mounted; stop the clock while it is hidden
  const focused = useIsFocused();
  const clock = useSharedValue(0);
  const frames = anim.frames;
  const view = anim.view;

  useEffect(() => {
    if (reduced || !focused) return;
    clock.value = 0;
    clock.value = withRepeat(withTiming(total, { duration: total * 1000, easing: Easing.linear }), -1, false);
    return () => cancelAnimation(clock);
  }, [clock, total, reduced, focused]);

  const pts = useDerivedValue(() => solve(poseAt(frames, clock.value), view));

  const f: Frame | undefined = size
    ? (() => {
        // a compact pose (crawling, lying) would otherwise be blown up to fill the box: never draw a body
        // bigger than a standing one (about 80 units from foot to head) would be at full height
        const scale = Math.min(size.w / box.w, size.h / box.h, size.h / STANDING_HEIGHT);
        return { scale, ox: (size.w - box.w * scale) / 2 - box.x * scale, oy: (size.h - box.h * scale) / 2 - box.y * scale };
      })()
    : undefined;

  return (
    <View style={{ flex: 1 }} onLayout={(e: LayoutChangeEvent) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
      {f && size && (
        <>
          {anim.props.map((p, i) => (
            <PropView key={i} prop={p} f={f} width={size.w} />
          ))}
          {FAR.map(([a, b]) => (
            // seen from the front, both sides are equally close, so both get the main colour
            <Bone key={a + b} pts={pts} a={a} b={b} width={LIMB} color={view === 'front' ? C.accent : FAR_COLOR} f={f} />
          ))}
          <Band pts={pts} f={f} />
          {BODY.map(([a, b]) => (
            <Bone key={a + b} pts={pts} a={a} b={b} width={a === 'hip' ? TORSO : LIMB} color={C.accent} f={f} />
          ))}
          <Head pts={pts} f={f} />
          {NEAR.map(([a, b]) => (
            <Bone key={a + b} pts={pts} a={a} b={b} width={LIMB} color={C.accent} f={f} />
          ))}
        </>
      )}
    </View>
  );
}

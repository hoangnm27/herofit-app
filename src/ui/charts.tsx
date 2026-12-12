import { useState } from 'react';
import { Pressable, View, type GestureResponderEvent } from 'react-native';

import type { TrendPoint } from '@/domain/stats';
import { Row, Text } from './kit';
import { C, R, S } from './theme';

const shortDate = (iso: string) => {
  const d = new Date(iso);
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
};

const fmt = (v: number) => String(Number(v.toFixed(Math.abs(v) < 10 ? 2 : 1)));

/**
 * Column chart for one series, one hue. Tap a column to read its exact value; the latest
 * value is labelled. An optional target draws as a thin neutral line with its own label.
 */
export function Columns({
  values,
  labels,
  unit,
  target,
  targetLabel,
  height = 120,
  color = C.accent,
}: {
  values: number[];
  labels: string[];
  unit: string;
  target?: number;
  targetLabel?: string;
  height?: number;
  color?: string;
}) {
  const [picked, setPicked] = useState<number | null>(null);
  const max = Math.max(1, target ?? 0, ...values) * 1.15;
  const shown = picked ?? values.length - 1;
  const every = Math.ceil(labels.length / 5);
  return (
    <View
      style={{ gap: S.xs }}
      accessible
      accessibilityLabel={values.map((v, i) => `${labels[i]}: ${fmt(v)} ${unit}`).join(', ')}>
      <Text v="small" color={C.muted}>
        {`${labels[shown]}: `}
        <Text v="small">{`${fmt(values[shown] ?? 0)} ${unit}`}</Text>
        {target !== undefined && targetLabel ? `  -  ${targetLabel}` : ''}
      </Text>
      <View style={{ height, justifyContent: 'flex-end' }}>
        {target !== undefined && (
          <View
            pointerEvents="none"
            style={{ position: 'absolute', left: 0, right: 0, bottom: (target / max) * height, height: 1, backgroundColor: C.muted, opacity: 0.6 }}
          />
        )}
        <Row gap={2} style={{ alignItems: 'flex-end', height }}>
          {values.map((v, i) => (
            <Pressable
              key={i}
              onPress={() => setPicked(i === picked ? null : i)}
              hitSlop={{ top: height }}
              style={{ flex: 1, height, justifyContent: 'flex-end' }}>
              <View
                style={{
                  height: v > 0 ? Math.max(3, (v / max) * height) : 2,
                  backgroundColor: v > 0 ? color : C.border,
                  opacity: i === shown ? 1 : 0.55,
                  borderTopLeftRadius: 4,
                  borderTopRightRadius: 4,
                }}
              />
            </Pressable>
          ))}
        </Row>
      </View>
      <Row gap={2}>
        {labels.map((l, i) => (
          <Text key={i} v="small" color={C.faint} style={{ flex: 1, fontSize: 10, textAlign: 'center' }} numberOfLines={1}>
            {i % every === (labels.length - 1) % every ? l : ''}
          </Text>
        ))}
      </Row>
    </View>
  );
}

/**
 * Line of dated readings on an axis fitted to the data (a change from 1.33 to 1.41 must be visible,
 * which a zero-based bar hides). Tap the chart to read the nearest reading.
 */
function Line({ points, unit, height = 64 }: { points: TrendPoint[]; unit: string; height?: number }) {
  const [width, setWidth] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const values = points.map((p) => p.value);
  let lo = Math.min(...values);
  let hi = Math.max(...values);
  const pad = (hi - lo) * 0.15 || Math.max(1, Math.abs(hi) * 0.05);
  lo -= pad;
  hi += pad;
  const dot = 8;
  const xy = values.map((v, i) => ({
    x: points.length === 1 ? width / 2 : dot / 2 + (i / (points.length - 1)) * (width - dot),
    y: dot / 2 + (1 - (v - lo) / (hi - lo)) * (height - dot),
  }));
  const shown = picked ?? points.length - 1;
  const pick = (e: GestureResponderEvent) => {
    const x = e.nativeEvent.locationX;
    let best = 0;
    xy.forEach((p, i) => (Math.abs(p.x - x) < Math.abs(xy[best].x - x) ? (best = i) : null));
    setPicked(best === picked ? null : best);
  };
  return (
    <View style={{ gap: S.xs }}>
      <Text v="small" color={C.muted}>
        {`${shortDate(points[shown].date)}: `}
        <Text v="small">{`${fmt(points[shown].value)}${unit ? ` ${unit}` : ''}`}</Text>
      </Text>
      <Pressable
        onPress={pick}
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
        style={{ height }}
        accessibilityLabel={points.map((p) => `${shortDate(p.date)}: ${fmt(p.value)} ${unit}`).join(', ')}>
        {width > 0 &&
          xy.slice(1).map((b, i) => {
            const a = xy[i];
            const len = Math.hypot(b.x - a.x, b.y - a.y);
            const angle = Math.atan2(b.y - a.y, b.x - a.x);
            return (
              <View
                key={`l${i}`}
                style={{
                  position: 'absolute',
                  left: (a.x + b.x) / 2 - len / 2,
                  top: (a.y + b.y) / 2 - 1,
                  width: len,
                  height: 2,
                  backgroundColor: C.accent,
                  opacity: 0.7,
                  transform: [{ rotate: `${angle}rad` }],
                }}
              />
            );
          })}
        {width > 0 &&
          xy.map((p, i) => (
            <View
              key={`d${i}`}
              style={{
                position: 'absolute',
                left: p.x - dot / 2,
                top: p.y - dot / 2,
                width: dot,
                height: dot,
                borderRadius: dot / 2,
                backgroundColor: i === shown ? C.accent : C.surface,
                borderWidth: 2,
                borderColor: C.accent,
              }}
            />
          ))}
      </Pressable>
      <Row style={{ justifyContent: 'space-between' }}>
        <Text v="small" color={C.faint} style={{ fontSize: 10 }}>
          {shortDate(points[0].date)}
        </Text>
        <Text v="small" color={C.faint} style={{ fontSize: 10 }}>
          {shortDate(points[points.length - 1].date)}
        </Text>
      </Row>
    </View>
  );
}

/** Dated readings: the change since the first one, and the line of readings. */
/** `higherIsBetter` null: the change is shown without judging it (body weight). */
export function Trend({ points, unit, higherIsBetter = true }: { points: TrendPoint[]; unit: string; higherIsBetter?: boolean | null }) {
  if (points.length < 2) return null;
  const first = points[0];
  const last = points[points.length - 1];
  const delta = Math.round((last.value - first.value) * 100) / 100;
  const better = delta === 0 || higherIsBetter === null ? undefined : delta > 0 === higherIsBetter;
  const recent = points.slice(-16);
  return (
    <View style={{ gap: S.xs }}>
      <Text v="small" color={C.muted}>
        {`${fmt(first.value)} -> ${fmt(last.value)}${unit ? ` ${unit}` : ''} so với ${shortDate(first.date)}  `}
        <Text v="small" color={better === undefined ? C.muted : better ? C.good : C.warn}>
          {`(${delta > 0 ? '+' : ''}${fmt(delta)})`}
        </Text>
      </Text>
      <Line points={recent} unit={unit} />
    </View>
  );
}

/** Progress of a count toward a target, with its status in words as well as colour. */
export function TargetRow({ label, value, target }: { label: string; value: number; target: number }) {
  const done = value >= target;
  const pct = Math.min(1, target ? value / target : 0);
  return (
    <View style={{ gap: 4 }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <Text v="small">{label}</Text>
        <Text v="small" color={C.muted}>
          {`${fmt(value)} / ${fmt(target)} hiệp`}
          <Text v="small" color={done ? C.good : C.muted}>{done ? '  - đủ' : ''}</Text>
        </Text>
      </Row>
      <View style={{ height: 8, backgroundColor: C.surface2, borderRadius: R.pill, overflow: 'hidden' }}>
        <View style={{ width: `${pct * 100}%`, height: '100%', backgroundColor: done ? C.good : C.accent, borderRadius: R.pill }} />
      </View>
    </View>
  );
}

import { useState } from 'react';
import { Pressable, View } from 'react-native';

import type { TrendPoint } from '@/domain/stats';
import { Row, Text } from './kit';
import { C, R, S } from './theme';

const shortDate = (iso: string) => {
  const d = new Date(iso);
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
};

const fmt = (v: number) => (Number.isInteger(v) ? String(v) : v.toFixed(v < 10 ? 2 : 1));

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

/** Small trend of dated values: first and latest value, the change, and a column per reading. */
/** `higherIsBetter` null: the change is shown without judging it (body weight). */
export function Trend({ points, unit, higherIsBetter = true }: { points: TrendPoint[]; unit: string; higherIsBetter?: boolean | null }) {
  if (!points.length) return null;
  const first = points[0];
  const last = points[points.length - 1];
  const delta = Math.round((last.value - first.value) * 100) / 100;
  const better = delta === 0 || higherIsBetter === null ? undefined : delta > 0 === higherIsBetter;
  const recent = points.slice(-12);
  return (
    <View style={{ gap: S.xs }}>
      {points.length > 1 && (
        <Text v="small" color={C.muted}>
          {`${shortDate(first.date)}: ${fmt(first.value)} ${unit}  ->  ${shortDate(last.date)}: ${fmt(last.value)} ${unit}  `}
          <Text v="small" color={better === undefined ? C.muted : better ? C.good : C.warn}>
            {`(${delta > 0 ? '+' : ''}${fmt(delta)})`}
          </Text>
        </Text>
      )}
      {points.length > 1 && (
        <Columns values={recent.map((p) => p.value)} labels={recent.map((p) => shortDate(p.date))} unit={unit} height={56} />
      )}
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

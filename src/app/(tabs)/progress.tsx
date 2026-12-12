import { useState } from 'react';
import { TextInput, View } from 'react-native';

import { getExercise } from '@/domain/catalog';
import type { BodyMeasure } from '@/domain/types';
import { useStore } from '@/state/store';
import { Bar, Button, Card, Label, Notice, Row, Screen, Text } from '@/ui/kit';
import { C, R, S } from '@/ui/theme';

const FIELDS: { key: keyof Omit<BodyMeasure, 'date'>; label: string; unit: string }[] = [
  { key: 'weightKg', label: 'Cân nặng', unit: 'kg' },
  { key: 'shoulderCm', label: 'Vòng vai', unit: 'cm' },
  { key: 'waistCm', label: 'Vòng eo', unit: 'cm' },
  { key: 'chestCm', label: 'Vòng ngực', unit: 'cm' },
];

function Spark({ values, color }: { values: number[]; color: string }) {
  if (values.length < 2) return null;
  const min = Math.min(...values);
  const max = Math.max(...values);
  return (
    <Row gap={3} style={{ alignItems: 'flex-end', height: 40 }}>
      {values.slice(-20).map((v, i) => (
        <View key={i} style={{ flex: 1, height: 6 + ((v - min) / (max - min || 1)) * 34, backgroundColor: color, borderRadius: 3, opacity: 0.5 + (i / values.length) * 0.5 }} />
      ))}
    </Row>
  );
}

export default function Progress() {
  const measures = useStore((s) => s.measures);
  const logs = useStore((s) => s.logs);
  const addMeasure = useStore((s) => s.addMeasure);
  const [form, setForm] = useState<Record<string, string>>({});

  const last = measures[measures.length - 1];
  const first = measures[0];
  const ratio = last?.shoulderCm && last?.waistCm ? last.shoulderCm / last.waistCm : undefined;
  const firstRatio = first?.shoulderCm && first?.waistCm ? first.shoulderCm / first.waistCm : undefined;

  const save = () => {
    const m: BodyMeasure = { date: new Date().toISOString() };
    for (const f of FIELDS) {
      const v = parseFloat((form[f.key] ?? '').replace(',', '.'));
      if (!Number.isNaN(v) && v > 0) m[f.key] = v;
    }
    if (Object.keys(m).length > 1) addMeasure(m);
    setForm({});
  };

  const totalSets = logs.reduce((s, l) => s + l.exercises.reduce((a, e) => a + e.sets.length, 0), 0);
  const totalMin = logs.reduce((s, l) => s + l.durationMin, 0);

  return (
    <Screen>
      <Text v="h1" style={{ marginTop: S.sm }}>
        Tiến độ
      </Text>

      <Card>
        <Label>Tỉ lệ vai / eo (chữ V)</Label>
        <Text v="num" color={C.accent}>
          {ratio ? ratio.toFixed(2) : '--'}
        </Text>
        {ratio && firstRatio && measures.length > 1 && (
          <Text v="small" color={ratio >= firstRatio ? C.good : C.warn}>{`${ratio >= firstRatio ? '+' : ''}${(ratio - firstRatio).toFixed(2)} so với lần đo đầu`}</Text>
        )}
        <Bar value={ratio ?? 0} max={1.7} />
        <Text v="small" color={C.faint}>
          Đo vòng vai quanh chỗ rộng nhất của bắp vai, vòng eo ngang rốn, buổi sáng trước khi ăn. Tỉ lệ càng cao thì hình chữ V
          càng rõ. Con số lý tưởng 1.6 chỉ để tham khảo về thẩm mỹ, không phải chỉ số sức khỏe.
        </Text>
      </Card>

      {FIELDS.map((f) => {
        const series = measures.map((m) => m[f.key]).filter((v): v is number => typeof v === 'number');
        if (!series.length) return null;
        return (
          <Card key={f.key}>
            <Row style={{ justifyContent: 'space-between' }}>
              <Text v="h3">{f.label}</Text>
              <Text v="h3" color={C.accent}>{`${series[series.length - 1]} ${f.unit}`}</Text>
            </Row>
            <Spark values={series} color={f.key === 'waistCm' || f.key === 'weightKg' ? C.info : C.accent} />
          </Card>
        );
      })}

      <Card>
        <Text v="h3">Đo hôm nay</Text>
        <Row gap={S.sm} style={{ flexWrap: 'wrap' }}>
          {FIELDS.map((f) => (
            <View key={f.key} style={{ flexGrow: 1, flexBasis: '40%', gap: 4 }}>
              <Text v="small" color={C.muted}>{`${f.label} (${f.unit})`}</Text>
              <TextInput
                keyboardType="decimal-pad"
                value={form[f.key] ?? ''}
                onChangeText={(t) => setForm((x) => ({ ...x, [f.key]: t }))}
                placeholder={last?.[f.key] ? String(last[f.key]) : '-'}
                placeholderTextColor={C.faint}
                style={{ backgroundColor: C.surface2, color: C.text, borderRadius: R.md, padding: S.md, fontSize: 18 }}
              />
            </View>
          ))}
        </Row>
        <Button title="Lưu số đo" onPress={save} />
        <Text v="small" color={C.faint}>
          Đo mỗi 1-2 tuần là đủ. Cân nặng dao động 1-2 kg mỗi ngày do nước, nhìn xu hướng thay vì từng con số.
        </Text>
      </Card>

      <Row gap={S.md}>
        <Card style={{ flex: 1 }}>
          <Label>Buổi tập</Label>
          <Text v="h1">{logs.length}</Text>
        </Card>
        <Card style={{ flex: 1 }}>
          <Label>Tổng hiệp</Label>
          <Text v="h1">{totalSets}</Text>
        </Card>
        <Card style={{ flex: 1 }}>
          <Label>Phút</Label>
          <Text v="h1">{totalMin}</Text>
        </Card>
      </Row>

      {logs.length === 0 && <Notice>Chưa có buổi tập nào. Hoàn thành buổi đầu tiên để xem lịch sử ở đây.</Notice>}
      {[...logs].reverse().slice(0, 20).map((l) => (
        <Card key={l.id}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Text v="h3">{new Date(l.date).toLocaleDateString('vi-VN', { weekday: 'short', day: '2-digit', month: '2-digit' })}</Text>
            <Text v="small" color={C.muted}>{`${l.durationMin} phút`}</Text>
          </Row>
          {l.exercises.map((e) => (
            <Text key={e.exerciseId} v="small" color={C.muted}>
              {`${getExercise(e.exerciseId).name.vi}: ${e.sets.map((s) => (s.reps !== undefined ? s.reps : `${s.seconds}s`) + (s.pain ? ' (đau)' : '')).join(', ')}`}
            </Text>
          ))}
        </Card>
      ))}
    </Screen>
  );
}

import { useMemo, useState } from 'react';
import { Alert, Pressable, TextInput, View } from 'react-native';

import { getExercise } from '@/domain/catalog';
import { dayMonth, weekdayDayMonth } from '@/domain/format';
import { exerciseTrends, measureSeries, muscleSetsThisWeek, parseMeasureForm, weeklyTotals } from '@/domain/stats';
import type { BodyMeasure, Muscle } from '@/domain/types';
import { useStore } from '@/state/store';
import { Columns, TargetRow, Trend } from '@/ui/charts';
import { Bar, Button, Card, DONE_BAR, DoneBar, Label, Notice, Row, Screen, Text } from '@/ui/kit';
import { MUSCLE_VI } from '@/ui/plan-view';
import { C, R, S } from '@/ui/theme';

const FIELDS: { key: keyof Omit<BodyMeasure, 'date'>; label: string; unit: string; higherIsBetter: boolean | null }[] = [
  // whether gaining weight is good depends on the goal, so its change is shown without a colour verdict
  { key: 'weightKg', label: 'Cân nặng', unit: 'kg', higherIsBetter: null },
  { key: 'shoulderCm', label: 'Vòng vai', unit: 'cm', higherIsBetter: true },
  { key: 'waistCm', label: 'Vòng eo', unit: 'cm', higherIsBetter: false },
  { key: 'chestCm', label: 'Vòng ngực', unit: 'cm', higherIsBetter: true },
];

export default function Progress() {
  const measures = useStore((s) => s.measures);
  const logs = useStore((s) => s.logs);
  const addMeasure = useStore((s) => s.addMeasure);
  const removeMeasure = useStore((s) => s.removeMeasure);
  const [formErrors, setFormErrors] = useState<string[]>([]);
  const plan = useStore((s) => s.plan);
  const weeks = useMemo(() => weeklyTotals(logs, 8), [logs]);
  const muscles = useMemo(() => muscleSetsThisWeek(logs, plan), [logs, plan]);
  const trends = useMemo(() => exerciseTrends(logs, plan).slice(0, 6), [logs, plan]);
  const ratioSeries = useMemo(() => measureSeries(measures, 'ratio'), [measures]);
  const targets = plan
    ? (Object.entries(plan.weeklySets) as [Muscle, number][])
        .filter(([m, v]) => m !== 'mobility' && m !== 'cardio' && v >= 2)
        .sort((a, b) => b[1] - a[1])
    : [];
  const [form, setForm] = useState<Record<string, string>>({});

  const last = measures[measures.length - 1];
  const first = measures[0];
  const ratio = last?.shoulderCm && last?.waistCm ? last.shoulderCm / last.waistCm : undefined;
  const firstRatio = first?.shoulderCm && first?.waistCm ? first.shoulderCm / first.waistCm : undefined;

  const save = () => {
    const { values, errors } = parseMeasureForm(form);
    setFormErrors(errors);
    if (errors.length || !Object.keys(values).length) return;
    addMeasure({ date: new Date().toISOString(), ...values });
    setForm({});
  };

  const askRemove = (m: BodyMeasure) =>
    Alert.alert('Xóa lần đo này?', describeMeasure(m), [
      { text: 'Hủy', style: 'cancel' },
      { text: 'Xóa', style: 'destructive', onPress: () => removeMeasure(m.date) },
    ]);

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
        {ratioSeries.length > 1 && <Trend points={ratioSeries} unit="" />}
        <Text v="small" color={C.faint}>
          Đo vòng vai quanh chỗ rộng nhất của bắp vai, vòng eo ngang rốn, buổi sáng trước khi ăn. Tỉ lệ càng cao thì hình chữ V
          càng rõ. Con số lý tưởng 1.6 chỉ để tham khảo về thẩm mỹ, không phải chỉ số sức khỏe.
        </Text>
      </Card>

      {plan && targets.length > 0 && (
        <Card>
          <Text v="h3">Tuần này theo nhóm cơ</Text>
          <Text v="small" color={C.muted}>
            Số hiệp bài chính đã tập từ thứ Hai, so với kế hoạch. Bài phụ trợ tính nửa hiệp cho cơ phụ.
          </Text>
          {targets.map(([m, v]) => (
            <TargetRow key={m} label={MUSCLE_VI[m]} value={muscles[m] ?? 0} target={v} />
          ))}
        </Card>
      )}

      {logs.length > 0 && (
        <Card>
          <Text v="h3">Số buổi mỗi tuần</Text>
          <Columns
            values={weeks.map((w) => w.sessions)}
            labels={weeks.map((w) => w.label)}
            unit="buổi"
            target={plan?.schedule.length}
            targetLabel={plan ? `kế hoạch ${plan.schedule.length} buổi` : undefined}
          />
          <Text v="small" color={C.faint}>
            8 tuần gần nhất, mỗi cột là một tuần bắt đầu từ thứ Hai. Chạm vào cột để xem số.
          </Text>
        </Card>
      )}

      {trends.length > 0 && (
        <Card>
          <Text v="h3">Tiến bộ từng bài</Text>
          <Text v="small" color={C.muted}>
            Hiệp tốt nhất mỗi buổi (nhiều rep nhất hoặc giữ lâu nhất), không tính hiệp báo đau. Rep tăng dần là dấu hiệu sẵn sàng
            lên tạ hoặc lên biến thể khó hơn.
          </Text>
          {trends.map((t) => (
            <View key={t.exerciseId} style={{ gap: 4, marginTop: S.xs }}>
              <Text v="small">{getExercise(t.exerciseId).name.vi}</Text>
              <Trend points={t.points} unit={t.unit} />
            </View>
          ))}
        </Card>
      )}

      {FIELDS.map((f) => {
        const series = measureSeries(measures, f.key);
        if (!series.length) return null;
        return (
          <Card key={f.key}>
            <Row style={{ justifyContent: 'space-between' }}>
              <Text v="h3">{f.label}</Text>
              <Text v="h3" color={C.accent}>{`${series[series.length - 1].value} ${f.unit}`}</Text>
            </Row>
            <Trend points={series} unit={f.unit} higherIsBetter={f.higherIsBetter} />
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
                inputAccessoryViewID={DONE_BAR}
                value={form[f.key] ?? ''}
                onChangeText={(t) => setForm((x) => ({ ...x, [f.key]: t }))}
                placeholder={last?.[f.key] ? String(last[f.key]) : '-'}
                placeholderTextColor={C.faint}
                style={{ backgroundColor: C.surface2, color: C.text, borderRadius: R.md, padding: S.md, fontSize: 18 }}
              />
            </View>
          ))}
        </Row>
        {formErrors.length > 0 && <Notice tone="bad">{formErrors.join('\n')}</Notice>}
        <DoneBar />
        <Button title="Lưu số đo" onPress={save} />
        <Text v="small" color={C.faint}>
          Đo mỗi 1-2 tuần là đủ. Cân nặng dao động 1-2 kg mỗi ngày do nước, nhìn xu hướng thay vì từng con số.
        </Text>
        {measures.length > 0 && (
          <View style={{ gap: S.xs, marginTop: S.xs }}>
            <Label>Lần đo gần đây</Label>
            {[...measures]
              .reverse()
              .slice(0, 5)
              .map((m) => (
                <Row key={m.date} style={{ justifyContent: 'space-between' }}>
                  <Text v="small" color={C.muted} style={{ flex: 1 }}>
                    {describeMeasure(m)}
                  </Text>
                  <Pressable onPress={() => askRemove(m)} hitSlop={10} accessibilityRole="button" accessibilityLabel="Xóa lần đo này">
                    <Text v="small" color={C.bad}>
                      Xóa
                    </Text>
                  </Pressable>
                </Row>
              ))}
          </View>
        )}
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
            <Text v="h3">{weekdayDayMonth(l.date)}</Text>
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

function describeMeasure(m: BodyMeasure): string {
  const day = dayMonth(m.date);
  const parts = FIELDS.filter((f) => m[f.key] !== undefined).map((f) => `${f.label.toLowerCase()} ${m[f.key]} ${f.unit}`);
  return `${day}: ${parts.join(', ')}`;
}

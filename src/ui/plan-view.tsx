import { router } from 'expo-router';
import { View } from 'react-native';

import { getExercise } from '@/domain/catalog';
import { LABELS } from '@/domain/intent';
import type { Muscle, Plan, Prescription, Session } from '@/domain/types';
import { Bar, Card, Icon, Label, Notice, Row, Text } from './kit';
import { C, S } from './theme';

export const WEEKDAYS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];

export const MUSCLE_VI: Record<Muscle, string> = {
  chest: 'Ngực',
  lats: 'Lưng xô',
  upper_back: 'Lưng trên',
  front_delts: 'Vai trước',
  side_delts: 'Vai giữa',
  rear_delts: 'Vai sau',
  biceps: 'Tay trước',
  triceps: 'Tay sau',
  forearms: 'Cẳng tay',
  quads: 'Đùi trước',
  hamstrings: 'Đùi sau',
  glutes: 'Mông',
  calves: 'Bắp chân',
  abs: 'Bụng',
  obliques: 'Liên sườn',
  lower_back: 'Lưng dưới',
  cardio: 'Tim mạch',
  mobility: 'Linh hoạt',
};

export function rxText(rx: Prescription): string {
  const amount = rx.reps ? `${rx.reps[0]}-${rx.reps[1]} rep` : `${rx.seconds}s`;
  const side = rx.perSide ? ' mỗi bên' : '';
  const tempo = rx.tempo ? `, nhịp ${rx.tempo}` : '';
  const rir = rx.rir !== undefined ? `, dư ${rx.rir} rep` : '';
  return `${rx.sets} x ${amount}${side}${tempo}${rir}`;
}

export function SessionCard({ session, day, onStart }: { session: Session; day?: number; onStart?: () => void }) {
  return (
    <Card onPress={onStart}>
      <Row style={{ justifyContent: 'space-between' }}>
        <View style={{ flex: 1 }}>
          {day !== undefined && <Label style={{ color: C.accent }}>{WEEKDAYS[day]}</Label>}
          <Text v="h3">{session.title}</Text>
          <Text v="small" color={C.muted}>
            {`${session.focus} - khoảng ${session.estMinutes} phút`}
          </Text>
        </View>
        {onStart && <Icon name="chevron" color={C.muted} />}
      </Row>
      {session.blocks.map((b) => (
        <View key={b.title} style={{ gap: 2, marginTop: S.xs }}>
          <Text v="label" color={b.kind === 'main' ? C.accent : C.faint}>
            {b.circuit ? `${b.title.toUpperCase()} - ${b.rounds} VÒNG` : b.title.toUpperCase()}
          </Text>
          {b.items.map((rx, i) => (
            <Row key={`${rx.exerciseId}${i}`} style={{ justifyContent: 'space-between' }}>
              <Text
                v="small"
                style={{ flex: 1 }}
                onPress={() => router.push({ pathname: '/exercise/[id]', params: { id: rx.exerciseId } })}>
                {getExercise(rx.exerciseId).name.vi}
              </Text>
              <Text v="small" color={C.muted}>
                {b.circuit ? `${rx.seconds}s / nghỉ ${rx.restSec}s` : rxText(rx)}
              </Text>
            </Row>
          ))}
        </View>
      ))}
    </Card>
  );
}

export function WeeklyVolume({ plan }: { plan: Plan }) {
  const entries = Object.entries(plan.weeklySets)
    .filter(([m]) => m !== 'mobility' && m !== 'cardio')
    .sort((a, b) => (b[1] ?? 0) - (a[1] ?? 0));
  const max = Math.max(20, ...entries.map(([, v]) => v ?? 0));
  return (
    <Card>
      <Text v="h3">Khối lượng mỗi tuần</Text>
      <Text v="small" color={C.muted}>
        Số hiệp nặng cho mỗi nhóm cơ. Người mới: 6-10 hiệp đã đủ để tiến bộ, tăng dần lên 10-20 hiệp.
      </Text>
      {entries.map(([m, v]) => (
        <View key={m} style={{ gap: 4 }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Text v="small">{MUSCLE_VI[m as Muscle]}</Text>
            <Text v="small" color={C.muted}>
              {(v ?? 0).toFixed(v && v % 1 ? 1 : 0)}
            </Text>
          </Row>
          <Bar value={v ?? 0} max={max} color={['lats', 'side_delts'].includes(m) ? C.accent : C.info} />
        </View>
      ))}
    </Card>
  );
}

export function PlanNotes({ plan }: { plan: Plan }) {
  return (
    <View style={{ gap: S.md }}>
      {plan.warnings.map((w) => (
        <Notice key={w} tone="warn">
          {w}
        </Notice>
      ))}
      <Card>
        <Text v="h3">Cách tiến bộ</Text>
        {plan.progressionNotes.map((n) => (
          <Text key={n} v="small" color={C.muted}>{`- ${n}`}</Text>
        ))}
      </Card>
      <Card>
        <Row>
          <Icon name="warning" size={18} color={C.warn} />
          <Text v="h3">An toàn</Text>
        </Row>
        {plan.safetyNotes.map((n) => (
          <Text key={n} v="small" color={C.muted}>{`- ${n}`}</Text>
        ))}
      </Card>
      <Card>
        <Text v="h3">Nguồn khoa học</Text>
        {plan.sources.map((s) => (
          <Text key={s} v="small" color={C.faint}>{`- ${s}`}</Text>
        ))}
      </Card>
    </View>
  );
}

export function goalLabel(plan: Plan) {
  return LABELS.goal[plan.goal];
}

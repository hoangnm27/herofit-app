import { router } from 'expo-router';

import { suggestEquipment } from '@/domain/engine';
import { LABELS } from '@/domain/intent';
import { useStore } from '@/state/store';
import { Button, Card, Grid, Label, Row, Screen, Text } from '@/ui/kit';
import { useLayout } from '@/ui/layout';
import { goalLabel, PlanNotes, SessionCard, WeeklyVolume } from '@/ui/plan-view';
import { C, S } from '@/ui/theme';

export default function PlanResult() {
  const plan = useStore((s) => s.plan);
  const profile = useStore((s) => s.profile);
  const { columns } = useLayout();
  if (!plan || !profile) return null;
  const buy = suggestEquipment(profile);

  return (
    <Screen>
      <Label style={{ marginTop: S.lg, color: C.accent }}>Kế hoạch của bạn</Label>
      <Text v="h1">{goalLabel(plan)}</Text>
      <Text color={C.muted}>{plan.summary}</Text>

      <Grid columns={columns}>
        {plan.sessions.map((s, i) => (
          <SessionCard key={s.id} session={s} day={plan.schedule[i]} />
        ))}
      </Grid>

      <WeeklyVolume plan={plan} />

      {buy.length > 0 && (
        <Card>
          <Text v="h3">Muốn tiến bộ nhanh hơn? Cân nhắc thêm</Text>
          {buy.map((b) => (
            <Row key={b.item} style={{ alignItems: 'flex-start' }}>
              <Text v="small" style={{ fontWeight: '700', width: 110 }}>
                {LABELS.equipment[b.item]}
              </Text>
              <Text v="small" color={C.muted} style={{ flex: 1 }}>
                {b.why}
              </Text>
            </Row>
          ))}
          <Text v="small" color={C.faint}>
            Plan hiện tại đã tối ưu cho đúng dụng cụ bạn đang có. Khi mua thêm, cập nhật hồ sơ để app dựng lại plan.
          </Text>
        </Card>
      )}

      <PlanNotes plan={plan} />
      <Button title="Bắt đầu tập" icon="play" onPress={() => router.replace('/(tabs)')} />
    </Screen>
  );
}

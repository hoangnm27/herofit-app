import { router } from 'expo-router';
import { Alert } from 'react-native';

import { effectiveSession, planWeek, useStore } from '@/state/store';
import { Button, Grid, Label, Screen, Text } from '@/ui/kit';
import { useLayout } from '@/ui/layout';
import { goalLabel, PlanNotes, SessionCard, WeeklyVolume } from '@/ui/plan-view';
import { C, S } from '@/ui/theme';

export default function PlanTab() {
  const plan = useStore((s) => s.plan)!;
  const overrides = useStore((s) => s.overrides);
  const week = planWeek(plan);
  const { columns } = useLayout();

  return (
    <Screen>
      <Label style={{ marginTop: S.sm, color: C.accent }}>{`Tuần ${week}`}</Label>
      <Text v="h1">{goalLabel(plan)}</Text>
      <Text color={C.muted}>{plan.summary}</Text>
      <Grid columns={columns}>
        {plan.sessions.map((s, i) => (
          <SessionCard
            key={s.id}
            session={effectiveSession(s, overrides, week)}
            day={plan.schedule[i]}
            onStart={() => router.push({ pathname: '/workout/[index]', params: { index: String(i) } })}
          />
        ))}
      </Grid>
      <WeeklyVolume plan={plan} />
      <PlanNotes plan={plan} />
      <Button
        title="Đổi mục tiêu / dựng lại kế hoạch"
        kind="secondary"
        onPress={() =>
          Alert.alert('Dựng lại kế hoạch?', 'Lịch sử tập vẫn được giữ. Mức tiến bộ của từng bài sẽ bắt đầu lại.', [
            { text: 'Hủy', style: 'cancel' },
            { text: 'Dựng lại', onPress: () => router.push('/onboarding') },
          ])
        }
      />
    </Screen>
  );
}

import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { isDeloadWeek } from '@/domain/progression';
import { effectiveSession, nextSessionIndex, planWeek, useStore } from '@/state/store';
import { Button, Card, Icon, Label, Notice, Row, Screen, Text } from '@/ui/kit';
import { goalLabel, SessionCard, WEEKDAYS } from '@/ui/plan-view';
import { C, S } from '@/ui/theme';

function greeting() {
  const h = new Date().getHours();
  return h < 11 ? 'Chào buổi sáng' : h < 18 ? 'Chào buổi chiều' : 'Chào buổi tối';
}

export default function Today() {
  const plan = useStore((s) => s.plan)!;
  const logs = useStore((s) => s.logs);
  const overrides = useStore((s) => s.overrides);
  const week = planWeek(plan);
  const idx = nextSessionIndex(plan, logs);
  const session = effectiveSession(plan.sessions[idx], overrides, week);

  const weekStart = new Date();
  weekStart.setHours(0, 0, 0, 0);
  weekStart.setDate(weekStart.getDate() - ((weekStart.getDay() + 6) % 7));
  const doneThisWeek = logs.filter((l) => new Date(l.date) >= weekStart).length;
  const streakDays = new Set(logs.map((l) => l.date.slice(0, 10))).size;
  const today = (new Date().getDay() + 6) % 7;
  const plannedToday = plan.schedule.includes(today);

  return (
    <Screen>
      <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start', marginTop: S.sm }}>
        <View style={{ flex: 1, marginRight: S.md }}>
          <Text v="small" color={C.muted}>
            {greeting()}
          </Text>
          <Text v="h1">{goalLabel(plan)}</Text>
        </View>
        <Pressable onPress={() => router.push('/settings')} hitSlop={12} accessibilityLabel="Cài đặt">
          <Icon name="settings" color={C.muted} />
        </Pressable>
      </Row>

      <Row gap={S.md}>
        <Card style={{ flex: 1 }}>
          <Label>Tuần</Label>
          <Text v="h1">{week}</Text>
        </Card>
        <Card style={{ flex: 1 }}>
          <Label>Tuần này</Label>
          <Text v="h1">{`${doneThisWeek}/${plan.sessions.length}`}</Text>
        </Card>
        <Card style={{ flex: 1 }}>
          <Label>Ngày tập</Label>
          <Text v="h1">{streakDays}</Text>
        </Card>
      </Row>

      <Row gap={6} style={{ justifyContent: 'space-between' }}>
        {WEEKDAYS.map((d, i) => {
          const planned = plan.schedule.includes(i);
          return (
            <View
              key={d}
              style={{
                flex: 1,
                alignItems: 'center',
                paddingVertical: S.sm,
                borderRadius: 10,
                backgroundColor: i === today ? C.accentSoft : C.surface,
                borderWidth: 1,
                borderColor: i === today ? C.accent : C.border,
              }}>
              <Text v="small" color={planned ? C.text : C.faint} style={{ fontWeight: '700' }}>
                {d}
              </Text>
              <View style={{ width: 6, height: 6, borderRadius: 3, marginTop: 4, backgroundColor: planned ? C.accent : 'transparent' }} />
            </View>
          );
        })}
      </Row>

      {isDeloadWeek(week) && (
        <Notice tone="info">Tuần nhẹ: số hiệp giảm khoảng 40% để cơ thể hồi phục. Tuần sau quay lại bình thường.</Notice>
      )}
      {!plannedToday && <Notice>Hôm nay là ngày nghỉ theo lịch. Đi bộ nhẹ 20-30 phút hoặc giãn cơ là đủ. Muốn tập thì vẫn bắt đầu được.</Notice>}

      <Label>Buổi tiếp theo</Label>
      <SessionCard session={session} onStart={() => router.push({ pathname: '/workout/[index]', params: { index: String(idx) } })} />
      <Button title="Bắt đầu buổi tập" icon="play" onPress={() => router.push({ pathname: '/workout/[index]', params: { index: String(idx) } })} />
    </Screen>
  );
}

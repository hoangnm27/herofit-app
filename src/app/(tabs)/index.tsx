import { router } from 'expo-router';
import { Alert, Pressable, View } from 'react-native';

import { backupDue, BACKUP_EVERY_DAYS } from '@/domain/backup';
import { isDeloadWeek } from '@/domain/progression';
import { exportBackup } from '@/state/backup-io';
import { effectiveSession, loggedSets, logFromActive, nextSessionIndex, planWeek, useStore } from '@/state/store';
import { Button, Card, Icon, Label, Notice, Row, Screen, Text } from '@/ui/kit';
import { goalLabel, SessionCard, WEEKDAYS } from '@/ui/plan-view';
import { C, S } from '@/ui/theme';

function ago(iso: string) {
  const min = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (min < 60) return `${Math.max(1, min)} phút trước`;
  if (min < 48 * 60) return `${Math.round(min / 60)} giờ trước`;
  return `${Math.round(min / 1440)} ngày trước`;
}

function greeting() {
  const h = new Date().getHours();
  return h < 11 ? 'Chào buổi sáng' : h < 18 ? 'Chào buổi chiều' : 'Chào buổi tối';
}

export default function Today() {
  const plan = useStore((s) => s.plan)!;
  const logs = useStore((s) => s.logs);
  const lastBackupAt = useStore((s) => s.lastBackupAt);
  const backupSnoozedAt = useStore((s) => s.backupSnoozedAt);
  const snoozeBackup = useStore((s) => s.snoozeBackup);
  const overrides = useStore((s) => s.overrides);
  const stored = useStore((s) => s.active);
  const finishWorkout = useStore((s) => s.finishWorkout);
  const clearActive = useStore((s) => s.clearActive);
  const week = planWeek(plan);
  const idx = nextSessionIndex(plan, logs);
  const session = effectiveSession(plan.sessions[idx], overrides, week);
  const active = stored && stored.planId === plan.id && plan.sessions[stored.sessionIndex] ? stored : undefined;
  const activeSession = active ? effectiveSession(plan.sessions[active.sessionIndex], overrides, week) : undefined;
  const activeSets = active ? loggedSets(active) : 0;
  const openWorkout = (i: number) => router.push({ pathname: '/workout/[index]', params: { index: String(i) } });
  const saveActivePart = () => {
    if (!active || !activeSession) return;
    const s = finishWorkout(logFromActive(active), activeSession);
    Alert.alert('Đã lưu buổi tập', s.length ? s.map((x) => x.message).join('\n') : 'Các hiệp đã tập được tính vào tiến độ.');
  };
  const dropActive = () =>
    Alert.alert('Bỏ buổi tập dở?', 'Các hiệp đã ghi của buổi này sẽ bị xóa.', [
      { text: 'Giữ lại', style: 'cancel' },
      { text: 'Bỏ', style: 'destructive', onPress: clearActive },
    ]);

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
        <Pressable onPress={() => router.push('/settings')} hitSlop={12} accessibilityRole="button" accessibilityLabel="Cài đặt">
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

      {backupDue(logs, lastBackupAt, backupSnoozedAt) && (
        <Notice tone="warn">
          <Text v="h3">Nên sao lưu dữ liệu</Text>
          <Text v="small">
            {`Hơn ${BACKUP_EVERY_DAYS} ngày tập chưa được sao lưu. Dữ liệu chỉ nằm trên máy này: mất máy hoặc gỡ app là mất. Lưu file vào Drive hoặc Files.`}
          </Text>
          <Row gap={S.sm} style={{ marginTop: S.sm }}>
            <Button
              title="Sao lưu ngay"
              kind="secondary"
              onPress={() => exportBackup().catch((e) => Alert.alert('Không xuất được file', e instanceof Error ? e.message : ''))}
              style={{ flex: 1 }}
            />
            <Button title="Để sau" kind="ghost" onPress={snoozeBackup} style={{ flex: 1 }} />
          </Row>
        </Notice>
      )}

      {active && activeSession && (
        <Notice tone="warn">
          <Text v="h3">Bạn đang tập dở buổi {activeSession.title}</Text>
          <Text v="small">{`Đã ghi ${activeSets} hiệp, dừng lại ${ago(active.updatedAt)}.`}</Text>
          <Button title="Tập tiếp" icon="play" onPress={() => openWorkout(active.sessionIndex)} style={{ marginTop: S.sm }} />
          <Row gap={S.sm}>
            {activeSets > 0 && <Button title="Lưu phần đã tập" kind="secondary" onPress={saveActivePart} style={{ flex: 1 }} />}
            <Button title="Bỏ buổi này" kind="ghost" onPress={dropActive} style={{ flex: 1 }} />
          </Row>
        </Notice>
      )}

      <Label>Buổi tiếp theo</Label>
      <SessionCard session={session} onStart={() => openWorkout(idx)} />
      {active?.sessionIndex !== idx && <Button title="Bắt đầu buổi tập" icon="play" onPress={() => openWorkout(idx)} />}
    </Screen>
  );
}

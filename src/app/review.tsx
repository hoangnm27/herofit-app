import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { profileContext } from '@/ai/context';
import { aiPlanReview } from '@/ai/providers';
import { deriveConstraints } from '@/domain/engine';
import { dayMonth } from '@/domain/format';
import { describeEdit, planSlots, rulesReview, type PlanEdit, type Review } from '@/domain/review';
import { currentAi } from '@/state/secrets';
import { canUndo, useStore } from '@/state/store';
import { Button, Card, Icon, Label, Notice, Row, Screen, Text } from '@/ui/kit';
import { C, S } from '@/ui/theme';

const MIN_WORKOUTS = 2;

/** Plan review: the coach reads the last weeks and proposes a few changes; nothing changes until the user applies one. */
export default function ReviewScreen() {
  const profile = useStore((s) => s.profile);
  const plan = useStore((s) => s.plan);
  const logs = useStore((s) => s.logs);
  const overrides = useStore((s) => s.overrides);
  const planChanges = useStore((s) => s.planChanges);
  const applyPlanChange = useStore((s) => s.applyPlanChange);
  const undoPlanChange = useStore((s) => s.undoPlanChange);
  const [review, setReview] = useState<Review>();
  const [busy, setBusy] = useState(false);
  const [aiError, setAiError] = useState<string>();
  const [decided, setDecided] = useState<Record<string, 'applied' | 'skipped'>>({});

  const planLogs = plan ? logs.filter((l) => l.sessionId.startsWith(plan.id)) : [];
  const enough = planLogs.length >= MIN_WORKOUTS;

  const run = async () => {
    if (!profile || !plan) return;
    setBusy(true);
    setAiError(undefined);
    setDecided({});
    const { measures } = useStore.getState();
    const slots = planSlots(plan, useStore.getState().overrides, deriveConstraints(profile));
    try {
      const ai = await currentAi();
      if (ai) {
        try {
          setReview(await aiPlanReview(ai, profileContext(profile, plan), { logs: planLogs, plan, slots, measures }));
          return;
        } catch (e) {
          setAiError(e instanceof Error ? e.message : String(e));
        }
      }
      setReview(rulesReview(planLogs, plan, slots));
    } finally {
      setBusy(false);
    }
  };

  const apply = (e: PlanEdit) => {
    applyPlanChange(e);
    setDecided((d) => ({ ...d, [e.key]: 'applied' }));
  };

  const recent = [...planChanges].reverse().slice(0, 5);

  return (
    <Screen edges={['top', 'bottom']}>
      <Row style={{ justifyContent: 'space-between' }}>
        <Text v="h1">Xem lại kế hoạch</Text>
        <Pressable onPress={() => router.back()} hitSlop={12} accessibilityRole="button" accessibilityLabel="Đóng">
          <Icon name="close" color={C.muted} />
        </Pressable>
      </Row>
      <Text color={C.muted}>
        Coach đọc 8 tuần tập gần nhất (số buổi, hiệp tốt nhất, những lần báo đau, số đo) và đề xuất tối đa 3 chỉnh sửa. Kế hoạch chỉ đổi khi bạn bấm Áp dụng, và có thể hoàn tác.
      </Text>

      {!plan || !profile ? (
        <Notice tone="warn">Chưa có kế hoạch. Tạo hồ sơ trước.</Notice>
      ) : !enough ? (
        <Notice>Cần ít nhất {MIN_WORKOUTS} buổi tập của kế hoạch này để xem lại. Hiện có {planLogs.length}.</Notice>
      ) : (
        <Button title={review ? 'Xem lại lần nữa' : 'Bắt đầu xem lại'} icon="coach" kind={review ? 'secondary' : 'primary'} onPress={run} loading={busy} />
      )}

      {aiError && (
        <Notice tone="warn">
          <Text v="small">Không gọi được AI ({aiError}). Dưới đây là đề xuất theo quy tắc của app.</Text>
        </Notice>
      )}

      {review && !busy && (
        <>
          <Card>
            <Label>{review.source === 'ai' ? 'Nhận xét của Coach AI' : 'Nhận xét theo quy tắc của app'}</Label>
            <Text selectable style={{ marginTop: S.xs }}>
              {review.summary}
            </Text>
          </Card>
          {review.edits.length === 0 ? (
            <Notice tone="good">Không cần đổi gì lúc này. Cứ tiếp tục kế hoạch hiện tại.</Notice>
          ) : (
            review.edits.map((e) => {
              const d = describeEdit(e);
              const state = decided[e.key];
              return (
                <Card key={e.key} style={{ gap: S.sm }}>
                  <Text v="h3">{d.title}</Text>
                  <Text color={C.accent}>{d.change}</Text>
                  <Text v="small" color={C.muted}>
                    {e.reason}
                  </Text>
                  {state === 'applied' ? (
                    <Row>
                      <Icon name="check" size={18} color={C.good} />
                      <Text v="small" color={C.good}>
                        Đã áp dụng, dùng từ buổi tập tới.
                      </Text>
                    </Row>
                  ) : state === 'skipped' ? (
                    <Text v="small" color={C.faint}>
                      Đã bỏ qua.
                    </Text>
                  ) : (
                    <Row>
                      <Button title="Áp dụng" icon="check" onPress={() => apply(e)} style={{ flex: 1 }} />
                      <Button title="Bỏ qua" kind="secondary" onPress={() => setDecided((x) => ({ ...x, [e.key]: 'skipped' }))} style={{ flex: 1 }} />
                    </Row>
                  )}
                </Card>
              );
            })
          )}
        </>
      )}

      {recent.length > 0 && (
        <Card style={{ gap: S.sm }}>
          <Label>Thay đổi đã áp dụng</Label>
          {recent.map((c) => {
            const d = describeEdit({ key: c.key, kind: kindOf(c.from, c.next), from: c.from, to: c.next, reason: c.reason });
            const undoable = canUndo(c, overrides);
            return (
              <Row key={c.at} style={{ justifyContent: 'space-between' }}>
                <View style={{ flex: 1 }}>
                  <Text v="small">
                    {dayMonth(c.at)}: {d.title} - {d.change}
                  </Text>
                </View>
                {undoable ? (
                  <Text
                    v="small"
                    color={C.accent}
                    onPress={() => {
                      undoPlanChange(c.at);
                      // the matching card of this review offers the change again
                      setDecided(({ [c.key]: _, ...rest }) => rest);
                    }}
                    accessibilityRole="button">
                    Hoàn tác
                  </Text>
                ) : (
                  <Text v="small" color={C.faint}>
                    Đã tập tiếp
                  </Text>
                )}
              </Row>
            );
          })}
        </Card>
      )}
      <Text v="small" color={C.faint}>
        Đề xuất chỉ chọn trong các bài hợp với hồ sơ, dụng cụ và vùng cần tránh của bạn. Đau kéo dài hãy hỏi bác sĩ.
      </Text>
    </Screen>
  );
}

function kindOf(from: { exerciseId: string; sets: number; reps?: [number, number]; seconds?: number }, to: typeof from): PlanEdit['kind'] {
  if (from.exerciseId !== to.exerciseId) return 'swap';
  if (from.sets !== to.sets) return 'sets';
  if (from.seconds !== to.seconds) return 'seconds';
  return 'reps';
}

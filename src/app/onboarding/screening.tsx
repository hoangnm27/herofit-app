import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { generatePlan } from '@/domain/engine';
import { evaluateScreening, SCREENING_QUESTIONS, screeningAdvice, type ScreeningAnswers } from '@/domain/safety';
import type { Profile } from '@/domain/types';
import { useStore } from '@/state/store';
import { Button, Card, Chip, Notice, Row, Screen, Text } from '@/ui/kit';
import { C, S } from '@/ui/theme';

export default function Screening() {
  const draft = useStore((s) => s.draft) ?? {};
  const setProfileAndPlan = useStore((s) => s.setProfileAndPlan);
  const [answers, setAnswers] = useState<ScreeningAnswers>({});
  const [stopReason, setStopReason] = useState<string>();

  const askPregnancy = draft.sex === 'female' && (draft.age ?? 0) >= 15 && (draft.age ?? 0) <= 50;
  const questions = SCREENING_QUESTIONS.filter((q) => !q.pregnancyOnly || askPregnancy);
  const answered = questions.every((q) => answers[q.id] !== undefined);
  const forChild = (draft.age ?? 30) < 18;

  const submit = () => {
    const screening = evaluateScreening(answers);
    const profile: Profile = {
      age: draft.age ?? 30,
      sex: draft.sex ?? 'other',
      experience: draft.experience ?? 'beginner',
      goal: draft.goal ?? 'general_fitness',
      disciplines: draft.disciplines ?? [],
      equipment: draft.equipment ?? [],
      daysPerWeek: draft.daysPerWeek ?? 3,
      minutesPerSession: draft.minutesPerSession ?? 30,
      problemAreas: draft.problemAreas ?? [],
      pregnant: !!(draft.pregnant || answers.pregnant),
      heightCm: draft.heightCm ?? undefined,
      weightKg: draft.weightKg ?? undefined,
      screening,
    };
    const r = generatePlan(profile);
    if (!r.ok) {
      setStopReason(r.reason);
      return;
    }
    setProfileAndPlan(profile, r.plan);
    router.replace('/onboarding/result');
  };

  return (
    <Screen>
      <Text v="h1" style={{ marginTop: S.lg }}>
        Sàng lọc sức khỏe
      </Text>
      <Text color={C.muted}>
        {forChild
          ? 'Phụ huynh trả lời giúp con. '
          : ''}
        Dựa trên bộ câu hỏi PAR-Q+. Trả lời thật để app chọn cường độ an toàn cho bạn.
      </Text>

      {questions.map((q, i) => (
        <Card key={q.id}>
          <Text>{`${i + 1}. ${q.text}`}</Text>
          <Row>
            <Chip label="Không" selected={answers[q.id] === false} onPress={() => setAnswers((a) => ({ ...a, [q.id]: false }))} />
            <Chip label="Có" selected={answers[q.id] === true} onPress={() => setAnswers((a) => ({ ...a, [q.id]: true }))} />
          </Row>
        </Card>
      ))}

      {answered && !stopReason && (
        <Notice tone={evaluateScreening(answers).level === 'clear' ? 'good' : 'warn'}>
          {screeningAdvice(evaluateScreening(answers))}
        </Notice>
      )}
      {stopReason && <Notice tone="bad">{stopReason}</Notice>}

      <View style={{ gap: S.sm }}>
        <Button title="Tạo kế hoạch" icon="check" disabled={!answered || !!stopReason} onPress={submit} />
        {stopReason && <Button title="Quay lại" kind="secondary" onPress={() => router.back()} />}
      </View>
    </Screen>
  );
}

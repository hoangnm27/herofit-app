import { router, useLocalSearchParams } from 'expo-router';
import { Linking, Pressable } from 'react-native';

import { EXERCISE_BY_ID } from '@/domain/catalog';
import { LABELS } from '@/domain/intent';
import { Card, Icon, Label, Notice, Row, Screen, Text, Wrap } from '@/ui/kit';
import { useLayout } from '@/ui/layout';
import { ExerciseMedia } from '@/ui/media';
import { MUSCLE_VI } from '@/ui/plan-view';
import { C, S } from '@/ui/theme';

export default function ExerciseDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { mediaHeight } = useLayout();
  const e = EXERCISE_BY_ID[id];
  if (!e) return null;
  const link = (otherId: string | undefined, label: string) =>
    otherId && EXERCISE_BY_ID[otherId] ? (
      <Card onPress={() => router.setParams({ id: otherId })}>
        <Label>{label}</Label>
        <Text v="h3">{EXERCISE_BY_ID[otherId].name.vi}</Text>
      </Card>
    ) : null;

  return (
    <Screen edges={['top', 'bottom']}>
      <Row style={{ justifyContent: 'space-between' }}>
        <Text v="small" color={C.muted}>
          {e.name.en}
        </Text>
        <Pressable onPress={() => router.back()} hitSlop={12} accessibilityRole="button" accessibilityLabel="Đóng">
          <Icon name="close" color={C.muted} />
        </Pressable>
      </Row>
      <Text v="h1">{e.name.vi}</Text>
      <ExerciseMedia exercise={e} height={mediaHeight} />

      <Wrap>
        <Text v="small" color={C.accent}>{`Cơ chính: ${e.primary.map((m) => MUSCLE_VI[m]).join(', ')}`}</Text>
        {e.secondary?.length ? (
          <Text v="small" color={C.muted}>{`Hỗ trợ: ${e.secondary.map((m) => MUSCLE_VI[m]).join(', ')}`}</Text>
        ) : null}
      </Wrap>
      <Text v="small" color={C.muted}>
        {`Độ khó ${e.difficulty}/5 - từ ${e.minAge} tuổi - ${e.requires.length ? e.requires.map((r) => LABELS.equipment[r]).join(', ') : 'không cần dụng cụ'}${e.unilateral ? ' - tập từng bên' : ''}`}
      </Text>

      <Card>
        <Text v="h3">Cách thực hiện</Text>
        {e.cues.map((c, i) => (
          <Text key={c}>{`${i + 1}. ${c}`}</Text>
        ))}
      </Card>
      {e.mistakes.length > 0 && (
        <Card>
          <Text v="h3">Lỗi hay gặp</Text>
          {e.mistakes.map((m) => (
            <Text key={m} v="small" color={C.warn}>{`- ${m}`}</Text>
          ))}
        </Card>
      )}
      {e.stresses.length > 0 && (
        <Notice tone="warn">{`Tạo áp lực lên: ${e.stresses.map((s) => LABELS.area[s]).join(', ')}. Bỏ qua nếu vùng này đang đau.`}</Notice>
      )}
      {link(e.easier, 'Dễ hơn')}
      {link(e.harder, 'Khó hơn')}

      {e.media?.map((m) => (
        <Text key={m.uri} v="small" color={C.faint} onPress={() => Linking.openURL(m.credit.source)} accessibilityRole="link" style={{ marginTop: S.xs }}>
          {`Media: ${m.credit.author}, ${m.credit.license}. Chạm để xem nguồn.`}
        </Text>
      ))}
    </Screen>
  );
}

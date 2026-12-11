import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, TextInput, View } from 'react-native';

import { extractIntent } from '@/ai/providers';
import { applyBackup, describeBackup, pickBackup } from '@/state/backup-io';
import { currentAi } from '@/state/secrets';
import { useStore } from '@/state/store';
import { Button, Card, Chip, Icon, Label, Notice, Row, Screen, Text, Wrap } from '@/ui/kit';
import { C, R, S } from '@/ui/theme';

const EXAMPLES = [
  'Mình muốn body chữ V như siêu anh hùng, tập tại nhà, chỉ có 1 quả tạ đơn. 4 buổi/tuần, 45 phút, nam 30 tuổi, mới tập.',
  'Nữ 28 tuổi, muốn giảm mỡ bụng và săn chắc, không có dụng cụ, 3 buổi/tuần 30 phút.',
  'Con tôi 9 tuổi, muốn vận động để phát triển chiều cao và tư thế tốt.',
  'Tôi 55 tuổi, hay đau lưng, muốn tập yoga nhẹ nhàng 20 phút mỗi ngày.',
];

export default function OnboardingStart() {
  const setDraft = useStore((s) => s.setDraft);
  const savedText = useStore((s) => s.goalText);
  const aiProvider = useStore((s) => s.ai.provider);
  const [text, setText] = useState(savedText ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  const analyse = async () => {
    setBusy(true);
    setError(undefined);
    const ai = await currentAi();
    const r = await extractIntent(text, ai);
    setBusy(false);
    if (r.error) setError(`AI lỗi: ${r.error}. Đã dùng bộ phân tích offline.`);
    setDraft(r.draft, text);
    router.push({ pathname: '/onboarding/profile', params: { source: r.source } });
  };

  return (
    <Screen>
      <View style={{ gap: S.sm, marginTop: S.xl }}>
        <Text v="label" color={C.accent}>
          HEROFIT
        </Text>
        <Text v="hero">Bạn muốn cơ thể mình trở thành thế nào?</Text>
        <Text color={C.muted}>
          Kể bằng lời của bạn: mục tiêu, dụng cụ đang có, thời gian rảnh, chấn thương nếu có. Coach sẽ dựng kế hoạch an toàn
          dựa trên hướng dẫn của WHO, ACSM và NSCA.
        </Text>
      </View>

      <Card>
        <TextInput
          value={text}
          onChangeText={setText}
          placeholder="Ví dụ: Tôi muốn vai rộng lưng xô như hero, tập ở nhà với 1 quả tạ..."
          placeholderTextColor={C.faint}
          multiline
          style={{ color: C.text, fontSize: 16, minHeight: 130, textAlignVertical: 'top' }}
        />
        <Row>
          <Icon name="mic" size={16} color={C.muted} />
          <Text v="small" color={C.muted} style={{ flex: 1 }}>
            Muốn nói thay vì gõ? Bấm biểu tượng micro trên bàn phím.
          </Text>
        </Row>
      </Card>

      <View style={{ gap: S.sm }}>
        <Label>Gợi ý</Label>
        <Wrap>
          {EXAMPLES.map((e) => (
            <Chip key={e} label={e.length > 48 ? `${e.slice(0, 46)}...` : e} onPress={() => setText(e)} />
          ))}
        </Wrap>
      </View>

      {error && <Notice tone="warn">{error}</Notice>}
      {aiProvider === 'none' && (
        <Notice>
          AI đang tắt, app dùng bộ phân tích từ khóa offline. Bật AI miễn phí trong Cài đặt để hiểu câu dài tốt hơn.
        </Notice>
      )}

      <Button title="Phân tích mục tiêu" icon="coach" onPress={analyse} disabled={text.trim().length < 8} loading={busy} />
      <Button
        title="Tự điền thông tin"
        kind="secondary"
        onPress={() => {
          setDraft({}, text);
          router.push('/onboarding/profile');
        }}
      />
      <Button
        title="Khôi phục từ file sao lưu"
        kind="ghost"
        onPress={async () => {
          try {
            const b = await pickBackup();
            if (!b) return;
            Alert.alert('Khôi phục dữ liệu?', describeBackup(b), [
              { text: 'Hủy', style: 'cancel' },
              {
                text: 'Khôi phục',
                onPress: () => {
                  applyBackup(b);
                  if (b.data.plan) router.replace('/(tabs)');
                },
              },
            ]);
          } catch (e) {
            Alert.alert('Không khôi phục được', e instanceof Error ? e.message : 'Không đọc được file.');
          }
        }}
      />
      <Button title="Cài đặt AI" kind="ghost" icon="settings" onPress={() => router.push('/settings')} />
      <View style={{ height: 1, backgroundColor: C.border, borderRadius: R.pill }} />
      <Text v="small" color={C.faint}>
        App hỗ trợ tập luyện, không thay thế bác sĩ. Bạn sẽ trả lời vài câu sàng lọc sức khỏe trước khi nhận kế hoạch.
      </Text>
    </Screen>
  );
}

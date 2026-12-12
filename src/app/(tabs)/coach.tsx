import { router } from 'expo-router';
import { useRef, useState, type ComponentRef } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { coachReply, type ChatMessage } from '@/ai/providers';
import { getExercise } from '@/domain/catalog';
import { LABELS } from '@/domain/intent';
import { currentAi } from '@/state/secrets';
import { useStore } from '@/state/store';
import { Button, Chip, Icon, Notice, Row, Text, Wrap } from '@/ui/kit';
import { useLayout } from '@/ui/layout';
import { C, R, S } from '@/ui/theme';

const STARTERS = [
  'Vì sao plan của tôi ít bài bụng mà vẫn giúp eo gọn?',
  'Tôi nên ăn bao nhiêu đạm mỗi ngày?',
  'Hôm nay tôi hơi đau vai, nên tập thế nào?',
  'Giải thích giúp tôi "dư 2 rep" nghĩa là gì?',
];

function buildContext(): string {
  const { profile, plan, logs } = useStore.getState();
  if (!profile || !plan) return 'No profile yet.';
  const recent = logs
    .slice(-3)
    .map((l) => `${l.date.slice(0, 10)}: ${l.exercises.map((e) => `${getExercise(e.exerciseId).name.en} ${e.sets.map((s) => s.reps ?? `${s.seconds}s`).join('/')}`).join('; ')}`)
    .join('\n');
  return [
    `Goal: ${LABELS.goal[profile.goal]}. Age ${profile.age}, sex ${profile.sex}, ${profile.experience}.`,
    `Equipment: ${profile.equipment.join(', ') || 'none'}. ${profile.daysPerWeek} days x ${profile.minutesPerSession} min.`,
    `Problem areas: ${profile.problemAreas.join(', ') || 'none'}. Screening: ${profile.screening.level}.${profile.pregnant ? ' Pregnant.' : ''}`,
    `Plan: ${plan.sessions.map((s) => `${s.title}: ${s.blocks.find((b) => b.kind === 'main')?.items.map((i) => getExercise(i.exerciseId).name.en).join(', ')}`).join(' | ')}`,
    recent ? `Recent workouts:\n${recent}` : 'No workouts logged yet.',
  ].join('\n');
}

export default function Coach() {
  const chat = useStore((s) => s.chat);
  const setChat = useStore((s) => s.setChat);
  const provider = useStore((s) => s.ai.provider);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const { contentMax, wide } = useLayout();
  const column = contentMax ? ({ width: '100%', maxWidth: contentMax, alignSelf: 'center' } as const) : undefined;

  const send = async (msg: string) => {
    if (!msg.trim()) return;
    const history: ChatMessage[] = [...chat, { role: 'user', text: msg.trim() }];
    setChat(history);
    setText('');
    setBusy(true);
    setError(undefined);
    try {
      const ai = await currentAi();
      if (!ai) throw new Error('Chưa có API key. Vào Cài đặt để bật AI.');
      const reply = await coachReply(ai, buildContext(), history);
      setChat([...history, { role: 'assistant', text: reply }]);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
      setTimeout(() => scroll.current?.scrollToEnd({ animated: true }), 100);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }} edges={['top']}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView ref={scroll} contentContainerStyle={[{ padding: wide ? S.xl : S.lg, gap: S.md, paddingBottom: S.xl }, column]}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Text v="h1">Coach AI</Text>
            {chat.length > 0 && (
              <Text v="small" color={C.accent} onPress={() => setChat([])}>
                Cuộc trò chuyện mới
              </Text>
            )}
          </Row>
          {provider === 'none' && (
            <Notice tone="warn">
              <Text v="small">AI đang tắt. Bật Gemini hoặc Groq miễn phí trong Cài đặt để trò chuyện với Coach.</Text>
              <Button title="Mở Cài đặt" kind="ghost" onPress={() => router.push('/settings')} />
            </Notice>
          )}
          {chat.length === 0 && (
            <>
              <Text color={C.muted}>Hỏi về kỹ thuật, dinh dưỡng, hồi phục hoặc vì sao plan được xếp như vậy. Coach biết hồ sơ và lịch sử tập của bạn.</Text>
              <Wrap>
                {STARTERS.map((s) => (
                  <Chip key={s} label={s} onPress={() => send(s)} />
                ))}
              </Wrap>
            </>
          )}
          {chat.map((m, i) => (
            <View
              key={i}
              style={{
                alignSelf: m.role === 'user' ? 'flex-end' : 'flex-start',
                maxWidth: '88%',
                backgroundColor: m.role === 'user' ? C.accent : C.surface,
                borderRadius: R.lg,
                padding: S.md,
                borderWidth: m.role === 'user' ? 0 : 1,
                borderColor: C.border,
              }}>
              <Text selectable color={m.role === 'user' ? '#fff' : C.text}>
                {m.text}
              </Text>
            </View>
          ))}
          {busy && <Text v="small" color={C.muted}>Coach đang trả lời...</Text>}
          {error && <Notice tone="bad">{error}</Notice>}
          <Text v="small" color={C.faint}>
            Coach AI có thể sai. Không dùng thay lời khuyên của bác sĩ.
          </Text>
        </ScrollView>
        <Row style={[{ padding: S.md, paddingBottom: Platform.OS === 'ios' && !wide ? 96 : S.md, borderTopWidth: 1, borderTopColor: C.border, backgroundColor: C.bg }, column]}>
          <TextInput
            value={text}
            onChangeText={setText}
            placeholder="Nhắn cho Coach..."
            placeholderTextColor={C.faint}
            multiline
            style={{ flex: 1, color: C.text, fontSize: 16, backgroundColor: C.surface, borderRadius: R.lg, paddingHorizontal: S.md, paddingVertical: S.sm, maxHeight: 120 }}
          />
          <View onTouchEnd={() => !busy && send(text)} style={{ padding: S.xs }}>
            <Icon name="send" size={32} color={text.trim() && !busy ? C.accent : C.faint} />
          </View>
        </Row>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

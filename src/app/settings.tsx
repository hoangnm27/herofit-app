import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Linking, Pressable, TextInput } from 'react-native';

import { DEFAULT_MODELS, listModels, type ProviderId } from '@/ai/providers';
import { EXERCISES } from '@/domain/catalog';
import { LABELS } from '@/domain/intent';
import { loadApiKey, saveApiKey } from '@/state/secrets';
import { useStore } from '@/state/store';
import { Button, Card, Chip, Icon, Label, Notice, Row, Screen, Text, Wrap } from '@/ui/kit';
import { C, R, S } from '@/ui/theme';

const PROVIDERS: { id: ProviderId; name: string; note: string; keyUrl?: string }[] = [
  { id: 'none', name: 'Tắt', note: 'Dùng bộ phân tích từ khóa offline. Không gửi dữ liệu đi đâu.' },
  {
    id: 'gemini',
    name: 'Google Gemini',
    note: 'Miễn phí, tiếng Việt tốt nhất trong các lựa chọn miễn phí. Lưu ý: ở gói miễn phí, Google được dùng nội dung bạn gửi để cải thiện sản phẩm. Không nên kể thông tin y tế chi tiết.',
    keyUrl: 'https://aistudio.google.com/apikey',
  },
  {
    id: 'groq',
    name: 'Groq',
    note: 'Miễn phí, nhanh, Groq cam kết không dùng dữ liệu để huấn luyện. Tiếng Việt kém hơn Gemini một chút.',
    keyUrl: 'https://console.groq.com/keys',
  },
];

const inputStyle = { backgroundColor: C.surface2, color: C.text, borderRadius: R.md, padding: S.md, fontSize: 15 } as const;

export default function Settings() {
  const ai = useStore((s) => s.ai);
  const setAi = useStore((s) => s.setAi);
  const profile = useStore((s) => s.profile);
  const reset = useStore((s) => s.reset);
  const [provider, setProvider] = useState<ProviderId>(ai.provider);
  const [model, setModel] = useState(ai.model);
  const [key, setKey] = useState('');
  const [models, setModels] = useState<string[]>([]);
  const [status, setStatus] = useState<{ tone: 'good' | 'bad'; text: string }>();
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (ai.provider !== 'none') loadApiKey(ai.provider).then(setKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const chooseProvider = (p: ProviderId) => {
    setProvider(p);
    setModel(p === ai.provider ? ai.model : p === 'none' ? '' : DEFAULT_MODELS[p]);
    setModels([]);
    setStatus(undefined);
    setKey('');
    if (p !== 'none') loadApiKey(p).then(setKey);
  };

  const test = async () => {
    setBusy(true);
    try {
      const list = await listModels({ provider, model, apiKey: key.trim() });
      setModels(list.slice(0, 40));
      setStatus({ tone: 'good', text: `Kết nối được. ${list.length} model khả dụng${list.includes(model) ? '' : '. Model hiện tại không có trong danh sách, hãy chọn một model bên dưới'}.` });
    } catch (e) {
      setStatus({ tone: 'bad', text: e instanceof Error ? e.message : String(e) });
    } finally {
      setBusy(false);
    }
  };

  const save = async () => {
    if (provider !== 'none') await saveApiKey(provider, key.trim());
    setAi({ provider, model: model.trim() });
    router.back();
  };

  const current = PROVIDERS.find((p) => p.id === provider)!;
  const credits = [...new Map(EXERCISES.flatMap((e) => e.media ?? []).map((m) => [`${m.credit.author}|${m.credit.license}`, m.credit])).values()];

  return (
    <Screen edges={['top', 'bottom']}>
      <Row style={{ justifyContent: 'space-between' }}>
        <Text v="h1">Cài đặt</Text>
        <Pressable onPress={() => router.back()} hitSlop={12}>
          <Icon name="close" color={C.muted} />
        </Pressable>
      </Row>

      <Card>
        <Text v="h3">AI Coach</Text>
        <Wrap>
          {PROVIDERS.map((p) => (
            <Chip key={p.id} label={p.name} selected={provider === p.id} onPress={() => chooseProvider(p.id)} />
          ))}
        </Wrap>
        <Text v="small" color={C.muted}>
          {current.note}
        </Text>
        {provider !== 'none' && (
          <>
            <Label>API key</Label>
            <TextInput value={key} onChangeText={setKey} placeholder="Dán API key" placeholderTextColor={C.faint} secureTextEntry autoCapitalize="none" autoCorrect={false}
              // iOS offers "Save Password?" for any secure field; oneTimeCode stops it saving the key to Keychain
              textContentType="oneTimeCode" autoComplete="off" style={inputStyle} />
            {current.keyUrl && (
              <Text v="small" color={C.accent} onPress={() => Linking.openURL(current.keyUrl!)}>
                Lấy key miễn phí tại đây
              </Text>
            )}
            <Label>Model</Label>
            <TextInput value={model} onChangeText={setModel} autoCapitalize="none" autoCorrect={false} style={inputStyle} />
            {models.length > 0 && (
              <Wrap>
                {models.map((m) => (
                  <Chip key={m} label={m} selected={m === model} onPress={() => setModel(m)} />
                ))}
              </Wrap>
            )}
            <Button title="Kiểm tra kết nối" kind="secondary" onPress={test} loading={busy} disabled={!key.trim()} />
            {status && <Notice tone={status.tone}>{status.text}</Notice>}
            <Text v="small" color={C.faint}>
              Key được lưu mã hóa trên máy bằng Secure Store. Chỉ phù hợp cho app dùng cá nhân.
            </Text>
          </>
        )}
        <Button title="Lưu" onPress={save} disabled={provider !== 'none' && (!key.trim() || !model.trim())} />
      </Card>

      {profile && (
        <Card>
          <Text v="h3">Hồ sơ</Text>
          <Text v="small" color={C.muted}>
            {`${LABELS.goal[profile.goal]} - ${profile.age} tuổi - ${LABELS.experience[profile.experience]}`}
          </Text>
          <Text v="small" color={C.muted}>
            {`Dụng cụ: ${profile.equipment.map((e) => LABELS.equipment[e]).join(', ') || 'không'}`}
          </Text>
          <Button title="Sửa hồ sơ và dựng lại kế hoạch" kind="secondary" onPress={() => router.push('/onboarding')} />
        </Card>
      )}

      <Card>
        <Text v="h3">Nguồn video và hình ảnh</Text>
        <Text v="small" color={C.muted}>
          Video và ảnh động dùng theo giấy phép mở, giữ nguyên ghi công tác giả:
        </Text>
        {credits.map((c) => (
          <Text key={`${c.author}${c.license}`} v="small" color={C.faint} onPress={() => Linking.openURL(c.source)}>
            {`- ${c.author} (${c.license})`}
          </Text>
        ))}
      </Card>

      <Notice tone="warn">
        HeroFit hỗ trợ tập luyện, không phải thiết bị y tế và không thay thế bác sĩ. Dừng tập và đi khám nếu thấy đau ngực, chóng mặt hoặc đau
        khớp kéo dài.
      </Notice>

      <Button
        title="Xóa toàn bộ dữ liệu"
        kind="danger"
        onPress={() =>
          Alert.alert('Xóa toàn bộ dữ liệu?', 'Hồ sơ, kế hoạch, lịch sử tập và số đo sẽ bị xóa. Không thể hoàn tác.', [
            { text: 'Hủy', style: 'cancel' },
            {
              text: 'Xóa',
              style: 'destructive',
              onPress: () => {
                reset();
                router.replace('/onboarding');
              },
            },
          ])
        }
      />
    </Screen>
  );
}

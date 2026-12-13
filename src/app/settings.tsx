import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Alert, Linking, Pressable, TextInput } from 'react-native';

import { DEFAULT_MODELS, listModels, type ProviderId } from '@/ai/providers';
import { EXERCISES } from '@/domain/catalog';
import { sessionMedia } from '@/domain/offline-media';
import { LABELS } from '@/domain/intent';
import { fmtTime } from '@/domain/reminders';
import { askNotificationPermission, sendTestReminder } from '@/notify/reminders';
import { applyBackup, describeBackup, exportBackup, pickBackup } from '@/state/backup-io';
import { loadApiKey, saveApiKey } from '@/state/secrets';
import { clearOfflineMedia, prefetchSessions, useOfflineSummary } from '@/state/offline-media';
import { effectiveSession, planWeek, useStore } from '@/state/store';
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

const REMINDER_TIMES = [
  [6, 0], [7, 0], [12, 0], [17, 0], [18, 0], [19, 0], [20, 0], [21, 0],
] as const;

const inputStyle = { backgroundColor: C.surface2, color: C.text, borderRadius: R.md, padding: S.md, fontSize: 15 } as const;

export default function Settings() {
  const ai = useStore((s) => s.ai);
  const setAi = useStore((s) => s.setAi);
  const profile = useStore((s) => s.profile);
  const reset = useStore((s) => s.reset);
  const reminder = useStore((s) => s.reminder);
  const setReminder = useStore((s) => s.setReminder);
  const plan = useStore((s) => s.plan);
  const [reminderNote, setReminderNote] = useState<{ ok: boolean; text: string }>();
  const [backupNote, setBackupNote] = useState<{ tone: 'good' | 'bad'; text: string }>();

  const doExport = async () => {
    setBackupNote(undefined);
    try {
      await exportBackup();
    } catch (e) {
      setBackupNote({ tone: 'bad', text: e instanceof Error ? e.message : 'Không xuất được file.' });
    }
  };
  const doRestore = async () => {
    setBackupNote(undefined);
    try {
      const b = await pickBackup();
      if (!b) return;
      Alert.alert('Khôi phục dữ liệu?', `${describeBackup(b)}\n\nDữ liệu hiện tại trên máy sẽ bị thay thế.`, [
        { text: 'Hủy', style: 'cancel' },
        {
          text: 'Khôi phục',
          onPress: () => {
            applyBackup(b);
            setBackupNote({ tone: 'good', text: 'Đã khôi phục. Key AI không nằm trong file sao lưu, nhập lại ở trên nếu cần.' });
          },
        },
      ]);
    } catch (e) {
      setBackupNote({ tone: 'bad', text: e instanceof Error ? e.message : 'Không đọc được file.' });
    }
  };

  const toggleReminder = async (on: boolean) => {
    setReminderNote(undefined);
    if (on && !(await askNotificationPermission())) {
      setReminderNote({ ok: false, text: 'Bạn chưa cho phép HeroFit gửi thông báo. Mở cài đặt của điện thoại để bật, rồi quay lại đây.' });
      return;
    }
    setReminder({ ...reminder, enabled: on });
  };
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
        <Pressable onPress={() => router.back()} hitSlop={12} accessibilityRole="button" accessibilityLabel="Đóng">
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
              <Text v="small" color={C.accent} onPress={() => Linking.openURL(current.keyUrl!)} accessibilityRole="link">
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

      <Card>
        <Text v="h3">Nhắc lịch tập</Text>
        <Text v="small" color={C.muted}>
          {plan
            ? `Thông báo vào các ngày tập (${plan.schedule.map((d) => ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'][d]).join(', ')}). Chạy hoàn toàn trên máy, không cần mạng.`
            : 'Tạo kế hoạch trước để có lịch nhắc.'}
        </Text>
        <Wrap>
          <Chip label="Tắt" selected={!reminder.enabled} onPress={() => toggleReminder(false)} />
          <Chip label="Bật" selected={reminder.enabled} onPress={() => toggleReminder(true)} />
        </Wrap>
        {reminder.enabled && (
          <>
            <Label>Giờ nhắc</Label>
            <Wrap>
              {REMINDER_TIMES.map(([hour, minute]) => (
                <Chip
                  key={`${hour}:${minute}`}
                  label={fmtTime({ hour, minute })}
                  selected={reminder.hour === hour && reminder.minute === minute}
                  onPress={() => setReminder({ ...reminder, hour, minute })}
                />
              ))}
            </Wrap>
            <Button
              title="Gửi thử thông báo"
              kind="ghost"
              onPress={async () => {
                const ok = await sendTestReminder();
                setReminderNote(ok ? { ok: true, text: 'Thông báo thử sẽ đến sau khoảng 5 giây. Thoát ra màn hình chính để thấy.' } : { ok: false, text: 'Bạn chưa cho phép HeroFit gửi thông báo. Mở cài đặt của điện thoại để bật, rồi quay lại đây.' });
              }}
            />
          </>
        )}
        {reminderNote && (
          <Notice tone={reminderNote.ok ? 'good' : 'warn'}>
            <Text v="small">{reminderNote.text}</Text>
            {!reminderNote.ok && <Button title="Mở cài đặt điện thoại" kind="secondary" onPress={() => Linking.openSettings()} />}
          </Notice>
        )}
      </Card>

      <Card>
        <Text v="h3">Sao lưu dữ liệu</Text>
        <Text v="small" color={C.muted}>
          Xuất hồ sơ, kế hoạch, lịch sử tập và số đo ra một file để cất vào Drive hoặc Files. Cài lại app thì khôi phục từ file đó. Key AI
          không nằm trong file.
        </Text>
        <Row gap={S.sm}>
          <Button title="Xuất file" kind="secondary" onPress={doExport} style={{ flex: 1 }} />
          <Button title="Khôi phục" kind="secondary" onPress={doRestore} style={{ flex: 1 }} />
        </Row>
        {backupNote && <Notice tone={backupNote.tone}>{backupNote.text}</Notice>}
      </Card>

      <OfflineVideos />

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
          <Text key={`${c.author}${c.license}`} v="small" color={C.faint} onPress={() => Linking.openURL(c.source)} accessibilityRole="link">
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

/** Download every clip of the plan so workouts play without a network. */
function OfflineVideos() {
  const plan = useStore((s) => s.plan);
  const overrides = useStore((s) => s.overrides);
  const sessions = useMemo(() => (plan ? plan.sessions.map((s) => effectiveSession(s, overrides, planWeek(plan))) : []), [plan, overrides]);
  const videos = useMemo(() => sessionMedia(sessions).videos, [sessions]);
  const { states, bytes } = useOfflineSummary(videos);
  if (!plan || !videos.length) return null;
  const have = states.filter((x) => x === 'local').length;
  const busy = states.some((x) => x === 'queued' || x === 'downloading');
  const failed = states.filter((x) => x === 'error').length;
  const mb = Math.round(bytes / 1e6);
  const clear = () =>
    Alert.alert('Xóa video đã tải?', 'Lần tập sau app sẽ tải lại video khi cần.', [
      { text: 'Hủy', style: 'cancel' },
      { text: 'Xóa', style: 'destructive', onPress: clearOfflineMedia },
    ]);
  return (
    <Card>
      <Text v="h3">Video tập offline</Text>
      <Text v="small" color={C.muted}>
        Tải sẵn video của kế hoạch về máy để tập không cần mạng và không phải chờ. Máy chủ video khá chậm nên tải hết mất vài phút, nên tải
        qua Wi-Fi. Khi bắt đầu một buổi tập, app cũng tự tải trước video của buổi đó.
      </Text>
      <Text v="small">{`Đã tải ${have}/${videos.length} video của kế hoạch - ${mb} MB trên máy`}</Text>
      {have < videos.length && (
        <Button
          title={busy ? `Đang tải ${have}/${videos.length}...` : failed ? 'Tải tiếp' : 'Tải video của kế hoạch'}
          icon="download"
          disabled={busy}
          onPress={() => prefetchSessions(sessions)}
        />
      )}
      {failed > 0 && !busy && <Notice tone="warn">{`${failed} video chưa tải được. Kiểm tra mạng rồi bấm Tải tiếp.`}</Notice>}
      {mb > 0 && <Button title="Xóa video đã tải" kind="ghost" onPress={clear} />}
    </Card>
  );
}

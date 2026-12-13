import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Switch, TextInput, View } from 'react-native';

import { BODY_AREAS, DISCIPLINES, EQUIPMENT, GOALS, LABELS, missingFields, type ProfileDraft } from '@/domain/intent';
import type { BodyArea, Discipline, Equipment } from '@/domain/types';
import { useStore } from '@/state/store';
import { Button, Card, Chip, DONE_BAR, DoneBar, Label, Notice, Row, Screen, Text, Wrap } from '@/ui/kit';
import { C, R, S } from '@/ui/theme';

const DAYS = [1, 2, 3, 4, 5, 6];
const MINUTES = [15, 20, 30, 45, 60, 75, 90];

function toggle<T>(list: T[] | null | undefined, v: T): T[] {
  const l = list ?? [];
  return l.includes(v) ? l.filter((x) => x !== v) : [...l, v];
}

export default function ProfileForm() {
  const { source } = useLocalSearchParams<{ source?: string }>();
  const stored = useStore((s) => s.draft) ?? {};
  const setDraft = useStore((s) => s.setDraft);
  const [d, setD] = useState<ProfileDraft>({ problemAreas: [], ...stored });
  const up = (patch: Partial<ProfileDraft>) => setD((x) => ({ ...x, ...patch }));
  const missing = missingFields(d);
  const filledByAi = Object.keys(stored).length > 0;

  return (
    <Screen>
      <Text v="h1" style={{ marginTop: S.lg }}>
        Kiểm tra lại thông tin
      </Text>
      {filledByAi && (
        <Notice tone="good">
          {`${source === 'ai' ? 'AI' : 'Bộ phân tích offline'} đã điền sẵn những gì bạn kể. Sửa lại nếu chưa đúng.`}
        </Notice>
      )}

      <Section title="Mục tiêu chính">
        <Wrap>
          {GOALS.map((g) => (
            <Chip key={g} label={LABELS.goal[g]} selected={d.goal === g} onPress={() => up({ goal: g })} />
          ))}
        </Wrap>
      </Section>

      <DoneBar />
      <Card>
        <Row gap={S.lg}>
          <View style={{ flex: 1, gap: S.sm }}>
            <Label>Tuổi</Label>
            <TextInput
              keyboardType="number-pad"
              inputAccessoryViewID={DONE_BAR}
              value={d.age ? String(d.age) : ''}
              onChangeText={(t) => up({ age: t ? Math.min(100, Number(t.replace(/\D/g, '')) || 0) : null })}
              placeholder="30"
              placeholderTextColor={C.faint}
              style={{ color: C.text, fontSize: 22, fontWeight: '700', backgroundColor: C.surface2, borderRadius: R.md, padding: S.md }}
            />
          </View>
          <View style={{ flex: 2, gap: S.sm }}>
            <Label>Giới tính</Label>
            <Wrap>
              {(['male', 'female', 'other'] as const).map((x) => (
                <Chip key={x} label={LABELS.sex[x]} selected={d.sex === x} onPress={() => up({ sex: x })} />
              ))}
            </Wrap>
          </View>
        </Row>
      </Card>

      <Section title="Kinh nghiệm tập">
        <Wrap>
          {(['beginner', 'intermediate', 'advanced'] as const).map((x) => (
            <Chip key={x} label={LABELS.experience[x]} selected={d.experience === x} onPress={() => up({ experience: x })} />
          ))}
        </Wrap>
      </Section>

      <Section title="Dụng cụ đang có (bỏ trống = không dụng cụ)">
        <Wrap>
          {EQUIPMENT.map((x) => (
            <Chip
              key={x}
              label={LABELS.equipment[x]}
              selected={!!d.equipment?.includes(x)}
              onPress={() => up({ equipment: toggle<Equipment>(d.equipment, x) })}
            />
          ))}
        </Wrap>
      </Section>

      <Section title="Bộ môn yêu thích">
        <Wrap>
          {DISCIPLINES.map((x) => (
            <Chip
              key={x}
              label={LABELS.discipline[x]}
              selected={!!d.disciplines?.includes(x)}
              onPress={() => up({ disciplines: toggle<Discipline>(d.disciplines, x) })}
            />
          ))}
        </Wrap>
      </Section>

      <Section title="Số buổi mỗi tuần">
        <Wrap>
          {DAYS.map((x) => (
            <Chip key={x} label={`${x} buổi`} selected={d.daysPerWeek === x} onPress={() => up({ daysPerWeek: x })} />
          ))}
        </Wrap>
      </Section>

      <Section title="Thời gian mỗi buổi">
        <Wrap>
          {MINUTES.map((x) => (
            <Chip key={x} label={`${x} phút`} selected={d.minutesPerSession === x} onPress={() => up({ minutesPerSession: x })} />
          ))}
        </Wrap>
      </Section>

      <Section title="Vùng hay đau hoặc từng chấn thương">
        <Wrap>
          {BODY_AREAS.map((x) => (
            <Chip
              key={x}
              label={LABELS.area[x]}
              selected={!!d.problemAreas?.includes(x)}
              onPress={() => up({ problemAreas: toggle<BodyArea>(d.problemAreas, x) })}
            />
          ))}
        </Wrap>
      </Section>

      {d.sex === 'female' && (d.age ?? 0) >= 15 && (d.age ?? 0) <= 50 && (
        <Card>
          <Row style={{ justifyContent: 'space-between' }}>
            <Text style={{ flex: 1 }}>Đang mang thai hoặc sau sinh dưới 6 tháng</Text>
            <Switch value={!!d.pregnant} onValueChange={(v) => up({ pregnant: v })} trackColor={{ true: C.accent }} />
          </Row>
        </Card>
      )}

      {missing.length > 0 && (
        <Notice tone="warn">{`Còn thiếu: ${missing.map((m) => FIELD_NAMES[m] ?? m).join(', ')}`}</Notice>
      )}
      <Button
        title="Tiếp: sàng lọc sức khỏe"
        disabled={missing.filter((m) => m !== 'equipment').length > 0}
        onPress={() => {
          setDraft({ ...d, equipment: d.equipment ?? [] });
          router.push('/onboarding/screening');
        }}
      />
    </Screen>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={{ gap: S.sm }}>
      <Label>{title}</Label>
      {children}
    </View>
  );
}

const FIELD_NAMES: Partial<Record<keyof ProfileDraft, string>> = {
  goal: 'mục tiêu',
  age: 'tuổi',
  sex: 'giới tính',
  experience: 'kinh nghiệm',
  equipment: 'dụng cụ',
  daysPerWeek: 'số buổi',
  minutesPerSession: 'thời gian',
};

import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { TextInput, View } from 'react-native';

import { EXERCISES } from '@/domain/catalog';
import { DISCIPLINES, EQUIPMENT, LABELS } from '@/domain/intent';
import type { Discipline, Equipment } from '@/domain/types';
import { useStore } from '@/state/store';
import { Card, Chip, Grid, Icon, Label, Row, Screen, Text, Wrap } from '@/ui/kit';
import { useLayout } from '@/ui/layout';
import { MUSCLE_VI } from '@/ui/plan-view';
import { C, R, S } from '@/ui/theme';

const strip = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd');

export default function Library() {
  const owned = useStore((s) => s.profile?.equipment ?? []);
  const [q, setQ] = useState('');
  const [disc, setDisc] = useState<Discipline | null>(null);
  const [mine, setMine] = useState(true);
  const [eq, setEq] = useState<Equipment | null>(null);
  const { columns } = useLayout();

  const list = useMemo(() => {
    const have = new Set<Equipment>(owned);
    if (have.has('dumbbell_pair')) have.add('dumbbell');
    const query = strip(q);
    return EXERCISES.filter(
      (e) =>
        (!disc || e.disciplines.includes(disc)) &&
        (!eq || e.requires.includes(eq)) &&
        (!mine || e.requires.every((r) => have.has(r))) &&
        (!query || strip(`${e.name.vi} ${e.name.en}`).includes(query)),
    );
  }, [q, disc, mine, eq, owned]);

  return (
    <Screen>
      <Text v="h1" style={{ marginTop: S.sm }}>
        Thư viện bài tập
      </Text>
      <TextInput
        value={q}
        onChangeText={setQ}
        placeholder="Tìm bài: hít đất, squat, pull-up..."
        placeholderTextColor={C.faint}
        style={{ backgroundColor: C.surface, borderRadius: R.md, padding: S.md, color: C.text, fontSize: 16, borderWidth: 1, borderColor: C.border }}
      />
      <Wrap>
        <Chip label="Dụng cụ của tôi" selected={mine} onPress={() => setMine((m) => !m)} />
        {DISCIPLINES.map((d) => (
          <Chip key={d} label={LABELS.discipline[d]} selected={disc === d} onPress={() => setDisc(disc === d ? null : d)} />
        ))}
      </Wrap>
      {!mine && (
        <Wrap>
          {EQUIPMENT.map((x) => (
            <Chip key={x} label={LABELS.equipment[x]} selected={eq === x} onPress={() => setEq(eq === x ? null : x)} />
          ))}
        </Wrap>
      )}
      <Label>{`${list.length} bài`}</Label>
      <Grid columns={columns} gap={S.md}>
        {list.map((e) => (
        <Card key={e.id} onPress={() => router.push({ pathname: '/exercise/[id]', params: { id: e.id } })}>
          <Row style={{ justifyContent: 'space-between' }}>
            <View style={{ flex: 1, gap: 2 }}>
              <Text v="h3">{e.name.vi}</Text>
              <Text v="small" color={C.muted}>
                {`${e.primary.map((m) => MUSCLE_VI[m]).join(', ')} - mức ${e.difficulty}/5${e.requires.length ? ` - ${e.requires.map((r) => LABELS.equipment[r]).join(', ')}` : ''}`}
              </Text>
            </View>
            {e.media?.length ? <Icon name="play" size={16} color={C.accent} /> : null}
            <Icon name="chevron" size={16} color={C.faint} />
          </Row>
        </Card>
        ))}
      </Grid>
    </Screen>
  );
}

import * as Haptics from 'expo-haptics';
import { useKeepAwake } from 'expo-keep-awake';
import { router, useLocalSearchParams } from 'expo-router';
import * as Speech from 'expo-speech';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, AppState, Pressable, View } from 'react-native';

import { getExercise } from '@/domain/catalog';
import type { ProgressSuggestion } from '@/domain/progression';
import { STOP_SIGNS } from '@/domain/safety';
import type { Block, ExerciseLog, Prescription, SetLog } from '@/domain/types';
import { askRestNotifications, cancelRestEnd, scheduleRestEnd } from '@/notify/rest';
import { prefetchSessions } from '@/state/offline-media';
import { effectiveSession, planWeek, useStore } from '@/state/store';
import { Bar, Button, Card, Chip, Icon, Label, Notice, Row, Screen, Text, Wrap } from '@/ui/kit';
import { useLayout } from '@/ui/layout';
import { ExerciseMedia } from '@/ui/media';
import { C, R, S, T } from '@/ui/theme';

/** seconds between the two sides of a timed two-sided exercise, to change position */
const SWITCH_SEC = 5;
const workSeconds = (rx: Prescription) => (rx.seconds ?? 30) * (rx.perSide ? 2 : 1) + (rx.perSide ? SWITCH_SEC : 0);

type Step =
  | { kind: 'work'; rx: Prescription; block: Block; set: number; sets: number; timed: boolean; seconds: number }
  | { kind: 'rest'; seconds: number; nextId?: string };

function buildSteps(blocks: Block[]): Step[] {
  const steps: Step[] = [];
  for (const b of blocks) {
    if (b.circuit) {
      const rounds = b.rounds ?? 1;
      for (let r = 1; r <= rounds; r++)
        b.items.forEach((rx) => {
          steps.push({ kind: 'work', rx, block: b, set: r, sets: rounds, timed: true, seconds: workSeconds(rx) });
          steps.push({ kind: 'rest', seconds: rx.restSec });
        });
      continue;
    }
    for (const rx of b.items)
      for (let s = 1; s <= rx.sets; s++) {
        const timed = rx.seconds !== undefined;
        steps.push({ kind: 'work', rx, block: b, set: s, sets: rx.sets, timed, seconds: timed ? workSeconds(rx) : 0 });
        steps.push({ kind: 'rest', seconds: rx.restSec });
      }
  }
  // drop trailing rest and attach "next up" names
  while (steps.length && steps[steps.length - 1].kind === 'rest') steps.pop();
  steps.forEach((s, i) => {
    if (s.kind === 'rest') {
      const next = steps.slice(i + 1).find((x) => x.kind === 'work');
      if (next?.kind === 'work') s.nextId = next.rx.exerciseId;
    }
  });
  return steps.filter((s) => s.kind === 'work' || s.seconds > 0);
}

function say(text: string) {
  Speech.stop();
  Speech.speak(text, { language: 'vi-VN', rate: 1.0 });
}

function useCountdown(seconds: number, running: boolean, onDone: () => void) {
  // each step remounts (keyed by index), so `seconds` is fixed for the hook's lifetime
  const [left, setLeft] = useState(seconds);
  const endAt = useRef(0);
  const doneRef = useRef(onDone);
  useEffect(() => {
    doneRef.current = onDone;
  });
  useEffect(() => {
    if (!running) return;
    endAt.current = Date.now() + left * 1000;
    const id = setInterval(() => {
      const l = Math.max(0, Math.ceil((endAt.current - Date.now()) / 1000));
      setLeft((prev) => {
        if (l !== prev && l <= 3 && l > 0) Haptics.selectionAsync();
        return l;
      });
      if (l === 0) {
        clearInterval(id);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        doneRef.current();
      }
    }, 200);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running]);
  // move the end time itself: the next tick recomputes `left` from it
  const add = (s: number) => {
    endAt.current += s * 1000;
    setLeft((l) => l + s);
  };
  return [left, add, endAt] as const;
}

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

export default function Workout() {
  useKeepAwake();
  const { index } = useLocalSearchParams<{ index: string }>();
  const plan = useStore((s) => s.plan)!;
  const overrides = useStore((s) => s.overrides);
  const finishWorkout = useStore((s) => s.finishWorkout);
  const saveActive = useStore((s) => s.saveActive);
  const clearActive = useStore((s) => s.clearActive);
  const session = useMemo(
    () => effectiveSession(plan.sessions[Number(index) || 0], overrides, planWeek(plan)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [index],
  );
  const steps = useMemo(() => buildSteps(session.blocks), [session]);
  // Fetch every clip of this session while the warm-up runs, so later exercises play at once.
  useEffect(() => prefetchSessions([session]), [session]);
  useEffect(() => {
    askRestNotifications();
  }, []);
  // Pick up a workout that was interrupted (app killed, phone restarted) at the step it reached.
  const [resume] = useState(() => {
    const a = useStore.getState().active;
    return a && a.planId === plan.id && a.sessionId === session.id ? a : undefined;
  });
  const [startedAt] = useState(() => Date.now() - (resume?.elapsedMs ?? 0));
  const [doneMinutes, setDoneMinutes] = useState(0);

  const [i, setI] = useState(() => Math.min(resume?.step ?? 0, steps.length));
  const [logs, setLogs] = useState<Record<string, SetLog[]>>(() => resume?.logs ?? {});
  const [summary, setSummary] = useState<ProgressSuggestion[] | null>(null);
  const [showStop, setShowStop] = useState(false);

  const step = steps[i];
  const finished = i >= steps.length;

  // Save after every step. Nothing is saved before the first step is done, so opening and
  // closing a workout leaves no trace.
  useEffect(() => {
    if (summary || i === 0) return;
    saveActive({
      planId: plan.id,
      sessionIndex: Number(index) || 0,
      sessionId: session.id,
      step: i,
      logs,
      elapsedMs: Date.now() - startedAt,
      updatedAt: new Date().toISOString(),
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [i, logs, summary]);

  const next = () => setI((x) => x + 1);
  const logSet = (exerciseId: string, entry: SetLog) =>
    setLogs((l) => ({ ...l, [exerciseId]: [...(l[exerciseId] ?? []), entry] }));

  const finish = () => {
    const exercises: ExerciseLog[] = Object.entries(logs).map(([exerciseId, sets]) => ({ exerciseId, sets }));
    const minutes = Math.round((Date.now() - startedAt) / 60000);
    setDoneMinutes(minutes);
    const s = finishWorkout(
      {
        id: `w-${Date.now()}`,
        sessionId: session.id,
        date: new Date().toISOString(),
        durationMin: minutes,
        exercises,
      },
      session,
    );
    setSummary(s);
  };

  const quit = () => {
    // Nothing logged yet (only warm-up or nothing at all): leave without recording a session,
    // otherwise an empty visit would count toward the weekly target and the streak.
    const counted = new Set(session.blocks.filter((b) => b.kind === 'main' || b.kind === 'conditioning').flatMap((b) => b.items.map((rx) => rx.exerciseId)));
    if (!Object.keys(logs).some((id) => counted.has(id))) {
      Alert.alert('Thoát buổi tập?', 'Chưa có hiệp nào được ghi, buổi này sẽ không được tính.', [
        { text: 'Tập tiếp', style: 'cancel' },
        {
          text: 'Thoát',
          style: 'destructive',
          onPress: () => {
            clearActive();
            router.back();
          },
        },
      ]);
      return;
    }
    Alert.alert('Dừng buổi tập?', 'Các hiệp đã tập sẽ được lưu.', [
      { text: 'Tập tiếp', style: 'cancel' },
      {
        text: 'Dừng và lưu',
        style: 'destructive',
        onPress: () => {
          finish();
          setI(steps.length);
        },
      },
    ]);
  };

  if (summary || finished) {
    return (
      <Screen>
        <Text v="hero" style={{ marginTop: S.xl }}>
          Xong buổi tập!
        </Text>
        <Text color={C.muted}>{summary ? `${session.title} - ${doneMinutes} phút` : session.title}</Text>
        {!summary && <Button title="Lưu buổi tập" icon="check" onPress={finish} />}
        {summary?.map((s, k) => (
          <Card key={k}>
            <Text v="h3">{getExercise(s.next.exerciseId).name.vi}</Text>
            <Text v="small" color={s.action === 'easier_variant' || s.action === 'reduce' ? C.warn : C.muted}>
              {s.message}
            </Text>
          </Card>
        ))}
        {summary && <Button title="Về trang chính" onPress={() => router.back()} />}
      </Screen>
    );
  }

  const progress = (i + 1) / steps.length;

  return (
    <Screen scroll edges={['top', 'bottom']}>
      <Row style={{ justifyContent: 'space-between' }}>
        <Pressable onPress={quit} hitSlop={12} accessibilityRole="button" accessibilityLabel="Dừng buổi tập">
          <Icon name="close" color={C.muted} />
        </Pressable>
        <Text v="small" color={C.muted}>
          {step.kind === 'work' ? step.block.title : 'Nghỉ'}
        </Text>
        <Pressable
          onPress={() => setShowStop((v) => !v)}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel="Dấu hiệu phải dừng tập"
          accessibilityState={{ expanded: showStop }}>
          <Icon name="warning" color={C.warn} />
        </Pressable>
      </Row>
      <Bar value={progress} max={1} />

      {showStop && (
        <Notice tone="bad">
          <Text v="h3">Dừng tập ngay nếu có:</Text>
          {STOP_SIGNS.map((s) => (
            <Text key={s} v="small">{`- ${s}`}</Text>
          ))}
          <Text v="small">Đau ngực kéo dài: gọi cấp cứu 115.</Text>
        </Notice>
      )}

      {step.kind === 'rest' ? (
        <RestStep key={i} seconds={step.seconds} nextId={step.nextId} onDone={next} />
      ) : (
        <WorkStep key={i} step={step} onDone={(entry) => {
          logSet(step.rx.exerciseId, entry);
          next();
        }} />
      )}
    </Screen>
  );
}

function RestStep({ seconds, nextId, onDone }: { seconds: number; nextId?: string; onDone: () => void }) {
  const [left, add, endAt] = useCountdown(seconds, true, onDone);
  const nextEx = nextId ? getExercise(nextId) : undefined;
  // phone locked or another app open: the system announces the end of the rest instead
  useEffect(() => {
    const sub = AppState.addEventListener('change', (st) => {
      if (st === 'background') scheduleRestEnd((endAt.current - Date.now()) / 1000, nextEx?.name.vi);
      else if (st === 'active') cancelRestEnd();
    });
    return () => {
      sub.remove();
      cancelRestEnd();
    };
  }, [endAt, nextEx]);
  useEffect(() => {
    if (left === 3 && nextEx) say(`Chuẩn bị: ${nextEx.name.vi}`);
  }, [left, nextEx]);
  return (
    <View style={{ gap: S.lg, alignItems: 'center', marginTop: S.xl }}>
      <Label>Nghỉ</Label>
      <Text style={[T.num, { fontSize: 72, lineHeight: 88 }]}>{fmt(left)}</Text>
      <Row>
        <Button title="+15s" kind="secondary" onPress={() => add(15)} />
        <Button title="Bỏ qua" kind="secondary" icon="next" onPress={onDone} />
      </Row>
      {nextEx && (
        <Card style={{ alignSelf: 'stretch' }}>
          <Label>Tiếp theo</Label>
          <Text v="h3">{nextEx.name.vi}</Text>
          <Text v="small" color={C.muted}>
            {nextEx.cues[0]}
          </Text>
        </Card>
      )}
    </View>
  );
}

function WorkStep({ step, onDone }: { step: Extract<Step, { kind: 'work' }>; onDone: (s: SetLog) => void }) {
  const ex = getExercise(step.rx.exerciseId);
  const [reps, setReps] = useState(step.rx.reps?.[1] ?? 10);
  const [rir, setRir] = useState<number | undefined>(step.rx.rir);
  const [pain, setPain] = useState(false);
  const [running, setRunning] = useState(false);
  const [left] = useCountdown(step.seconds, running, () => onDone({ seconds: step.rx.seconds, pain }));
  const { split, mediaHeight } = useLayout();
  const two = !!step.rx.perSide;
  // timed: first side, a short pause to change position, second side
  const side = step.rx.seconds ?? 30;
  const phase: 1 | 'switch' | 2 = !two || !step.timed ? 1 : left > side + SWITCH_SEC ? 1 : left > side ? 'switch' : 2;
  const shown = !two || !step.timed ? left : phase === 1 ? left - side - SWITCH_SEC : phase === 'switch' ? left - side : left;
  // counted reps: the first side's count is kept while the second side is counted
  const [repSide, setRepSide] = useState<1 | 2>(1);
  const [firstReps, setFirstReps] = useState<number>();
  const curSide = step.timed ? phase : repSide;

  useEffect(() => {
    say(ex.name.vi);
  }, [ex.name.vi]);
  const prevPhase = useRef(phase);
  useEffect(() => {
    if (phase === prevPhase.current) return;
    prevPhase.current = phase;
    if (phase === 'switch') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      say('Đổi bên');
    } else if (phase === 2) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      say('Bên thứ hai, bắt đầu');
    }
  }, [phase]);
  // count the last seconds of the first side too, not only of the whole step
  useEffect(() => {
    if (running && phase === 1 && two && step.timed && shown > 0 && shown <= 3) Haptics.selectionAsync();
  }, [running, phase, two, step.timed, shown]);
  const switchReps = () => {
    setFirstReps(reps);
    setReps(step.rx.reps?.[1] ?? 10);
    setRepSide(2);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    say('Đổi bên');
  };
  const sideBadge = two && (
    <View
      accessibilityLiveRegion="polite"
      style={{
        alignSelf: 'center',
        paddingHorizontal: S.lg,
        paddingVertical: S.xs,
        borderRadius: R.pill,
        backgroundColor: curSide === 'switch' ? C.accent : C.surface2,
      }}>
      <Text v="h3" color={curSide === 'switch' ? C.bg : C.text}>
        {curSide === 'switch' ? 'ĐỔI BÊN' : curSide === 1 ? 'Bên thứ nhất (1/2)' : 'Bên thứ hai (2/2)'}
      </Text>
    </View>
  );

  const cues = (
    <Card>
      {ex.cues.map((c) => (
        <Text key={c} v="small">{`- ${c}`}</Text>
      ))}
      {ex.mistakes.length > 0 && (
        <Text v="small" color={C.warn}>{`Tránh: ${ex.mistakes.join('; ')}`}</Text>
      )}
    </Card>
  );

  const controls = (
    <>
      <View>
        <Label style={{ color: C.accent }}>{`${step.block.circuit ? 'Vòng' : 'Hiệp'} ${step.set}/${step.sets}`}</Label>
        <Text v="h1">{ex.name.vi}</Text>
        <Text color={C.muted}>
          {step.timed
            ? `${step.rx.seconds}s${step.rx.perSide ? ' mỗi bên' : ''}`
            : `${step.rx.reps?.[0]}-${step.rx.reps?.[1]} rep${step.rx.perSide ? ' mỗi bên' : ''}${step.rx.tempo ? `, nhịp ${step.rx.tempo}` : ''}`}
        </Text>
      </View>
      {!split && cues}

      {step.timed ? (
        <View style={{ alignItems: 'center', gap: S.md }}>
          {sideBadge}
          <Text style={[T.num, { fontSize: 72, lineHeight: 88 }, phase === 'switch' && { color: C.accent }]}>{fmt(shown)}</Text>
          {phase === 'switch' && <Text v="small" color={C.muted}>Chuyển tư thế sang bên còn lại</Text>}
          <Row>
            <Button title={running ? 'Tạm dừng' : 'Bắt đầu'} icon={running ? 'pause' : 'play'} onPress={() => setRunning((r) => !r)} />
            <Button title="Xong" kind="secondary" onPress={() => onDone({ seconds: step.rx.seconds, pain })} />
          </Row>
        </View>
      ) : (
        <Card>
          {sideBadge}
          <Label>{`Số rep đã làm${two ? (repSide === 1 ? ' - bên thứ nhất' : ' - bên thứ hai') : ''}`}</Label>
          {firstReps !== undefined && <Text v="small" color={C.muted} style={{ textAlign: 'center' }}>{`Bên thứ nhất: ${firstReps} rep`}</Text>}
          <Row style={{ justifyContent: 'center' }} gap={S.xl}>
            <Stepper label="-" onPress={() => setReps((r) => Math.max(0, r - 1))} />
            <Text style={T.num}>{reps}</Text>
            <Stepper label="+" onPress={() => setReps((r) => r + 1)} />
          </Row>
          <Label>Còn làm thêm được mấy rep?</Label>
          <Wrap>
            {[0, 1, 2, 3, 4].map((n) => (
              <Chip key={n} label={n === 4 ? '4+' : String(n)} selected={rir === n} onPress={() => setRir(n)} />
            ))}
          </Wrap>
          {step.rx.rir !== undefined && (
            <Text v="small" color={C.faint}>{`Mục tiêu: dừng khi còn dư khoảng ${step.rx.rir} rep, không tập tới kiệt sức.`}</Text>
          )}
        </Card>
      )}

      <Chip label={pain ? 'Có đau khớp trong hiệp này' : 'Đau khớp? Chạm để báo'} selected={pain} onPress={() => setPain((p) => !p)} />
      {!step.timed && two && repSide === 1 && <Button title="Xong bên thứ nhất, đổi bên" icon="next" onPress={switchReps} />}
      {!step.timed && (!two || repSide === 2) && (
        // the weaker side sets the pace of progression
        <Button title="Xong hiệp" icon="check" onPress={() => onDone({ reps: Math.min(reps, firstReps ?? reps), rir, pain })} />
      )}
    </>
  );

  // iPad held sideways: media and cues on the left, counting and buttons on the right, no scrolling mid-set
  if (split)
    return (
      <View style={{ flexDirection: 'row', gap: S.xl, alignItems: 'flex-start' }}>
        <View style={{ flex: 1.2, gap: S.md }}>
          <ExerciseMedia exercise={ex} height={mediaHeight} />
          {cues}
        </View>
        <View style={{ flex: 1, gap: S.md }}>{controls}</View>
      </View>
    );
  // phone order: media, title, cues, then the counter
  return (
    <View style={{ gap: S.md }}>
      <ExerciseMedia exercise={ex} height={mediaHeight} />
      {controls}
    </View>
  );
}

function Stepper({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label === '+' ? 'Thêm 1 rep' : 'Bớt 1 rep'}
      onPress={() => {
        Haptics.selectionAsync();
        onPress();
      }}
      style={{ width: 56, height: 56, borderRadius: R.pill, backgroundColor: C.surface2, alignItems: 'center', justifyContent: 'center' }}>
      <Text v="h1">{label}</Text>
    </Pressable>
  );
}

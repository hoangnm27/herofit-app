import * as Haptics from 'expo-haptics';
import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import type { ReactNode } from 'react';
import {
  ActivityIndicator,
  InputAccessoryView,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text as RNText,
  View,
  type StyleProp,
  type TextProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useLayout } from './layout';
import { C, R, S, T } from './theme';

type Variant = keyof typeof T;

export function Text({ v = 'body', color, style, ...rest }: TextProps & { v?: Variant; color?: string }) {
  return <RNText {...rest} style={[T[v], { color: color ?? C.text }, style]} />;
}

export function Screen({
  children,
  scroll = true,
  edges = ['top'],
  padded = true,
}: {
  children: ReactNode;
  scroll?: boolean;
  edges?: ('top' | 'bottom')[];
  padded?: boolean;
}) {
  const { contentMax, wide } = useLayout();
  const pad = padded ? { padding: wide ? S.xl : S.lg, gap: S.lg } : undefined;
  // on a large screen the column is capped and centred instead of stretching edge to edge
  const width: ViewStyle = contentMax ? { width: '100%', maxWidth: contentMax, alignSelf: 'center' } : {};
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }} edges={edges}>
      {scroll ? (
        <KeyboardLift>
          <ScrollView
            contentContainerStyle={[pad, width, { paddingBottom: 120 }]}
            keyboardShouldPersistTaps="handled"
            // iOS keeps the focused field above the keyboard; dragging the page closes the keyboard
            automaticallyAdjustKeyboardInsets
            keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}>
            {children}
          </ScrollView>
        </KeyboardLift>
      ) : (
        <View style={[{ flex: 1 }, pad, width]}>{children}</View>
      )}
    </SafeAreaView>
  );
}

/**
 * Android draws edge to edge, so the window no longer shrinks for the keyboard: shrink the page
 * ourselves and the scroll view brings the focused field back on screen. iOS uses the scroll view's
 * keyboard insets instead.
 */
function KeyboardLift({ children }: { children: ReactNode }) {
  if (Platform.OS !== 'android') return children;
  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
      {children}
    </KeyboardAvoidingView>
  );
}

/** Give number fields `inputAccessoryViewID={DONE_BAR}`: the iOS number pad has no key that closes it. */
export const DONE_BAR = 'herofit-done-bar';

/** A "Xong" bar above the iOS number pad. Render once in a screen whose fields use DONE_BAR. */
export function DoneBar() {
  // the iPad number pad is a popover that closes on a tap outside; a bar there only covers the form
  if (Platform.OS !== 'ios' || Platform.isPad) return null;
  return (
    <InputAccessoryView nativeID={DONE_BAR}>
      <View style={{ flexDirection: 'row', justifyContent: 'flex-end', backgroundColor: C.surface2, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: C.border }}>
        <Pressable onPress={() => Keyboard.dismiss()} accessibilityRole="button" hitSlop={8} style={{ paddingHorizontal: S.lg, paddingVertical: S.md }}>
          <RNText style={{ color: C.accent, fontSize: 17, fontWeight: '600' }}>Xong</RNText>
        </Pressable>
      </View>
    </InputAccessoryView>
  );
}

export function Card({ children, style, onPress }: { children: ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void }) {
  const body = <View style={[styles.card, style]}>{children}</View>;
  if (!onPress) return body;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => {
        Haptics.selectionAsync();
        onPress();
      }}
      style={({ pressed }) => ({ opacity: pressed ? 0.85 : 1, transform: [{ scale: pressed ? 0.99 : 1 }] })}>
      {body}
    </Pressable>
  );
}

export function Button({
  title,
  onPress,
  kind = 'primary',
  icon,
  disabled,
  loading,
  style,
}: {
  title: string;
  onPress: () => void;
  kind?: 'primary' | 'secondary' | 'ghost' | 'danger';
  icon?: IconName;
  disabled?: boolean;
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const bg = { primary: C.accent, secondary: C.surface2, ghost: 'transparent', danger: C.badSoft }[kind];
  const fg = { primary: '#fff', secondary: C.text, ghost: C.accent, danger: C.bad }[kind];
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled || loading}
      onPress={() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        onPress();
      }}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: bg, opacity: disabled ? 0.4 : pressed ? 0.8 : 1 },
        style,
      ]}>
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <>
          {icon && <Icon name={icon} size={18} color={fg} />}
          <Text v="h3" color={fg}>
            {title}
          </Text>
        </>
      )}
    </Pressable>
  );
}

export function Chip({ label, selected, onPress }: { label: string; selected?: boolean; onPress?: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected }}
      onPress={() => {
        Haptics.selectionAsync();
        onPress?.();
      }}
      style={[styles.chip, selected && { backgroundColor: C.accentSoft, borderColor: C.accent }]}>
      <Text v="small" color={selected ? C.accent : C.text} style={{ fontWeight: '600' }}>
        {label}
      </Text>
    </Pressable>
  );
}

export function Row({ children, gap = S.sm, style }: { children: ReactNode; gap?: number; style?: StyleProp<ViewStyle> }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center', gap }, style]}>{children}</View>;
}

/** Cards in `columns` equal columns; one column is a plain stack. */
export function Grid({ children, columns, gap = S.lg }: { children: ReactNode[]; columns: number; gap?: number }) {
  if (columns <= 1) return <View style={{ gap }}>{children}</View>;
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -gap / 2 }}>
      {children.map((c, i) => (
        <View key={i} style={{ width: `${100 / columns}%`, paddingHorizontal: gap / 2, marginBottom: gap }}>
          {c}
        </View>
      ))}
    </View>
  );
}

export function Wrap({ children, gap = S.sm }: { children: ReactNode; gap?: number }) {
  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap }}>{children}</View>;
}

export function Label({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) {
  return (
    <Text v="label" color={C.muted} style={[{ textTransform: 'uppercase' }, style]}>
      {children}
    </Text>
  );
}

/** Text with {values} in it arrives as an array of strings and numbers; it still needs a <Text>. */
const isPlainText = (c: ReactNode): boolean =>
  typeof c === 'string' || typeof c === 'number' || (Array.isArray(c) && c.length > 0 && c.every((x) => typeof x === 'string' || typeof x === 'number'));

export function Notice({ tone = 'info', children }: { tone?: 'info' | 'warn' | 'bad' | 'good'; children: ReactNode }) {
  const map = {
    info: [C.surface2, C.info],
    warn: [C.warnSoft, C.warn],
    bad: [C.badSoft, C.bad],
    good: [C.goodSoft, C.good],
  } as const;
  const [bg, fg] = map[tone];
  return (
    <View style={[styles.notice, { backgroundColor: bg, borderLeftColor: fg }]}>
      {isPlainText(children) ? <Text v="small">{children}</Text> : children}
    </View>
  );
}

export function Bar({ value, max, color = C.accent }: { value: number; max: number; color?: string }) {
  const pct = Math.max(0, Math.min(1, max ? value / max : 0));
  return (
    <View style={{ height: 8, backgroundColor: C.surface2, borderRadius: R.pill, overflow: 'hidden' }}>
      <View style={{ width: `${pct * 100}%`, height: '100%', backgroundColor: color, borderRadius: R.pill }} />
    </View>
  );
}

export type IconName = keyof typeof ICONS;

// SF Symbols on iOS, Material Symbols on Android.
export const ICONS = {
  home: { ios: 'flame.fill', android: 'local_fire_department' },
  plan: { ios: 'calendar', android: 'calendar_month' },
  library: { ios: 'figure.strengthtraining.traditional', android: 'fitness_center' },
  progress: { ios: 'chart.line.uptrend.xyaxis', android: 'trending_up' },
  coach: { ios: 'sparkles', android: 'auto_awesome' },
  play: { ios: 'play.fill', android: 'play_arrow' },
  pause: { ios: 'pause.fill', android: 'pause' },
  check: { ios: 'checkmark', android: 'check' },
  close: { ios: 'xmark', android: 'close' },
  next: { ios: 'forward.fill', android: 'skip_next' },
  timer: { ios: 'timer', android: 'timer' },
  settings: { ios: 'gearshape.fill', android: 'settings' },
  info: { ios: 'info.circle', android: 'info' },
  warning: { ios: 'exclamationmark.triangle.fill', android: 'warning' },
  send: { ios: 'arrow.up.circle.fill', android: 'send' },
  mic: { ios: 'mic.fill', android: 'mic' },
  chevron: { ios: 'chevron.right', android: 'chevron_right' },
  plus: { ios: 'plus', android: 'add' },
  heart: { ios: 'heart.fill', android: 'favorite' },
  download: { ios: 'arrow.down.circle.fill', android: 'download' },
} as const;

export function Icon({ name, size = 22, color = C.text }: { name: IconName; size?: number; color?: string }) {
  return (
    <SymbolView
      name={ICONS[name] as SymbolViewProps['name']}
      size={size}
      tintColor={color}
      fallback={<RNText style={{ color, fontSize: size * 0.8 }}>*</RNText>}
    />
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: C.surface, borderRadius: R.lg, padding: S.lg, gap: S.sm, borderWidth: 1, borderColor: C.border },
  button: {
    minHeight: 52,
    paddingHorizontal: S.xl,
    borderRadius: R.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: S.sm,
  },
  chip: {
    paddingHorizontal: S.md,
    paddingVertical: S.sm,
    borderRadius: R.pill,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: C.surface,
  },
  notice: { padding: S.md, borderRadius: R.md, borderLeftWidth: 3, gap: S.xs },
});

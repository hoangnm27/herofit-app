import { DarkTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';

import { syncReminders } from '@/notify/reminders';
import { useStore } from '@/state/store';
import { C } from '@/ui/theme';

SplashScreen.preventAutoHideAsync();

const theme = {
  ...DarkTheme,
  colors: { ...DarkTheme.colors, background: C.bg, card: C.bg, primary: C.accent, text: C.text, border: C.border },
};

export function useHydrated() {
  const [ready, setReady] = useState(() => useStore.persist.hasHydrated());
  useEffect(() => {
    const off = useStore.persist.onFinishHydration(() => setReady(true));
    // hydration may have finished between the first render and this effect
    if (useStore.persist.hasHydrated()) Promise.resolve().then(() => setReady(true));
    return off;
  }, []);
  return ready;
}

/** Keep the OS reminders in line with the plan's training days and the reminder setting. */
function useReminderSync(ready: boolean) {
  const reminder = useStore((s) => s.reminder);
  const schedule = useStore((s) => s.plan?.schedule);
  const minutes = useStore((s) => (s.plan ? Math.round(s.plan.sessions.reduce((n, x) => n + x.estMinutes, 0) / s.plan.sessions.length) : 30));
  const days = schedule?.join(',') ?? '';
  useEffect(() => {
    if (!ready) return;
    syncReminders(schedule ?? [], schedule ? reminder : { ...reminder, enabled: false }, minutes).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, days, reminder.enabled, reminder.hour, reminder.minute, minutes]);
}

export default function RootLayout() {
  const ready = useHydrated();
  useReminderSync(ready);
  useEffect(() => {
    if (ready) SplashScreen.hideAsync();
  }, [ready]);
  if (!ready) return null;

  return (
    <ThemeProvider value={theme}>
      <StatusBar style="light" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.bg } }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="onboarding" />
        <Stack.Screen name="workout/[index]" options={{ gestureEnabled: false, animation: 'slide_from_bottom' }} />
        <Stack.Screen name="exercise/[id]" options={{ presentation: 'modal' }} />
        <Stack.Screen name="settings" options={{ presentation: 'modal' }} />
        <Stack.Screen name="review" options={{ presentation: 'modal' }} />
      </Stack>
    </ThemeProvider>
  );
}

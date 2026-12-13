import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';

const REST_ID = 'rest-end';
const CHANNEL = 'rest-timer';

/**
 * Ask once, as a workout starts, so the end of a rest can be announced while the phone is locked or
 * another app is open. Never asks again after the owner answered.
 */
export async function askRestNotifications(): Promise<void> {
  const p = await Notifications.getPermissionsAsync();
  if (p.granted || !p.canAskAgain || p.status !== 'undetermined') return;
  await Notifications.requestPermissionsAsync();
}

/** Local notification when the rest ends; scheduled only while the app is in the background. */
export async function scheduleRestEnd(seconds: number, next?: string): Promise<void> {
  if (seconds < 2) return;
  if (!(await Notifications.getPermissionsAsync()).granted) return;
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL, { name: 'Hết giờ nghỉ', importance: AndroidImportance.HIGH });
  }
  await Notifications.scheduleNotificationAsync({
    identifier: REST_ID,
    content: { title: 'Hết giờ nghỉ', body: next ? `Tiếp theo: ${next}` : 'Vào hiệp tiếp theo.', sound: true },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: Math.round(seconds), channelId: CHANNEL },
  });
}

export async function cancelRestEnd(): Promise<void> {
  await Notifications.cancelScheduledNotificationAsync(REST_ID).catch(() => undefined);
}

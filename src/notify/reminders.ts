import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';

import { reminderTriggers, type Reminder } from '@/domain/reminders';

const CHANNEL = 'training-reminders';

/** Ask for permission (shows the system prompt once). True when notifications may be shown. */
export async function askNotificationPermission(): Promise<boolean> {
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  if (!current.canAskAgain) return false;
  const res = await Notifications.requestPermissionsAsync();
  return res.granted;
}

/**
 * Replace every scheduled reminder with one weekly local notification per training day.
 * Local only: nothing leaves the phone and no push server is involved.
 * Never prompts; returns false when permission is missing so the caller can explain.
 */
export async function syncReminders(schedule: number[], r: Reminder, minutes: number): Promise<boolean> {
  await Notifications.cancelAllScheduledNotificationsAsync();
  const triggers = reminderTriggers(schedule, r);
  if (!triggers.length) return true;
  if (!(await Notifications.getPermissionsAsync()).granted) return false;
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL, {
      name: 'Nhắc lịch tập',
      importance: AndroidImportance.DEFAULT,
    });
  }
  for (const t of triggers) {
    await Notifications.scheduleNotificationAsync({
      content: {
        title: 'Đến giờ tập rồi',
        body: `Buổi tập hôm nay khoảng ${minutes} phút. Khởi động kỹ trước khi vào bài chính.`,
      },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.WEEKLY, channelId: CHANNEL, ...t },
    });
  }
  return true;
}

/** One notification a few seconds from now, so the owner can see reminders really arrive. */
export async function sendTestReminder(seconds = 5): Promise<boolean> {
  if (!(await askNotificationPermission())) return false;
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL, { name: 'Nhắc lịch tập', importance: AndroidImportance.DEFAULT });
  }
  await Notifications.scheduleNotificationAsync({
    content: { title: 'HeroFit', body: 'Thông báo thử: nhắc lịch tập đang hoạt động.' },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds, channelId: CHANNEL },
  });
  return true;
}

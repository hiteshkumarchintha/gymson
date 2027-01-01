import { isRunningInExpoGo } from 'expo';
import {
  AndroidImportance,
  cancelAllScheduledNotificationsAsync,
  getPermissionsAsync,
  IosAuthorizationStatus,
  requestPermissionsAsync,
  SchedulableTriggerInputTypes,
  scheduleNotificationAsync,
  setNotificationChannelAsync,
  setNotificationHandler,
  type NotificationPermissionsStatus,
  type SchedulableNotificationTriggerInput,
} from 'expo-notifications';

import type { PlannedReminder } from '@/domain/reminders';

export type ReminderPermission = 'granted' | 'denied' | 'undetermined' | 'unsupported';

const CHANNEL = 'reminders';

setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

const toPermission = ({ granted, canAskAgain, ios }: NotificationPermissionsStatus): ReminderPermission => {
  if (granted || ios?.status === IosAuthorizationStatus.PROVISIONAL) return 'granted';
  return canAskAgain ? 'undetermined' : 'denied';
};

export async function getReminderPermission(): Promise<ReminderPermission> {
  return toPermission(await getPermissionsAsync());
}

export async function requestReminderPermission(): Promise<ReminderPermission> {
  // Android 13+ only shows the prompt once a channel exists.
  await createChannel();
  const permission = toPermission(await requestPermissionsAsync());
  return permission === 'granted' ? 'granted' : 'denied';
}

async function createChannel(): Promise<void> {
  try {
    await setNotificationChannelAsync(CHANNEL, { name: 'Reminders', importance: AndroidImportance.DEFAULT });
  } catch (error) {
    // Expo Go for Android cannot create channels (https://github.com/expo/expo/issues/53907).
    // Android then shows reminders in the library's fallback channel.
    if (!isRunningInExpoGo()) throw error;
  }
}

function toTrigger(reminder: PlannedReminder): SchedulableNotificationTriggerInput {
  switch (reminder.repeat) {
    case 'daily':
      return { type: SchedulableTriggerInputTypes.DAILY, channelId: CHANNEL, hour: reminder.hour, minute: reminder.minute };
    case 'weekly':
      return { type: SchedulableTriggerInputTypes.WEEKLY, channelId: CHANNEL, weekday: reminder.weekday, hour: reminder.hour, minute: reminder.minute };
    case 'none':
      return { type: SchedulableTriggerInputTypes.DATE, channelId: CHANNEL, date: reminder.date };
  }
}

/** Replaces everything that is scheduled with `reminders`. All of them are local. */
export async function scheduleReminders(reminders: PlannedReminder[]): Promise<void> {
  await cancelAllScheduledNotificationsAsync();
  if (reminders.length === 0 || (await getReminderPermission()) !== 'granted') return;
  await createChannel();
  for (const reminder of reminders) {
    await scheduleNotificationAsync({
      content: { title: reminder.title, body: reminder.body },
      trigger: toTrigger(reminder),
    });
  }
}

import { isRunningInExpoGo } from 'expo';
import { cancelAllScheduledNotificationsAsync, scheduleNotificationAsync, setNotificationChannelAsync } from 'expo-notifications';

import { openMigratedDb } from '@/db/__tests__/test-db';
import { setSettings } from '@/db/settings-repository';
import { DEFAULT_REMINDERS } from '@/domain/reminders';
import { requestReminderPermission } from '@/services/notifications';
import { syncReminders } from '@/services/reminder-sync';

jest.mock('expo', () => ({ isRunningInExpoGo: jest.fn() }));
jest.mock('expo-notifications', () => ({
  AndroidImportance: { DEFAULT: 5 },
  IosAuthorizationStatus: { PROVISIONAL: 3 },
  SchedulableTriggerInputTypes: { DAILY: 'daily', WEEKLY: 'weekly', DATE: 'date' },
  cancelAllScheduledNotificationsAsync: jest.fn(async () => {}),
  getPermissionsAsync: jest.fn(async () => ({ granted: true, canAskAgain: true })),
  requestPermissionsAsync: jest.fn(async () => ({ granted: true, canAskAgain: true })),
  scheduleNotificationAsync: jest.fn(async () => 'id'),
  setNotificationChannelAsync: jest.fn(async () => null),
  setNotificationHandler: jest.fn(),
}));

const mealsOn = JSON.stringify({ ...DEFAULT_REMINDERS, meals: { ...DEFAULT_REMINDERS.meals, enabled: true } });

beforeEach(() => jest.clearAllMocks());

it('still schedules in Expo Go, where creating a channel fails', async () => {
  jest.mocked(isRunningInExpoGo).mockReturnValue(true);
  jest.mocked(setNotificationChannelAsync).mockRejectedValue(new Error('NullPointerException'));
  const { db } = await openMigratedDb();
  await setSettings(db, { reminders: mealsOn });
  expect(await requestReminderPermission()).toBe('granted');
  await syncReminders(db, { force: true });
  expect(scheduleNotificationAsync).toHaveBeenCalledTimes(3);
});

it('reports a channel failure in an installed app', async () => {
  jest.mocked(isRunningInExpoGo).mockReturnValue(false);
  jest.mocked(setNotificationChannelAsync).mockRejectedValueOnce(new Error('broken'));
  await expect(requestReminderPermission()).rejects.toThrow('broken');
});

it('reports a scheduling failure and works again on the next try', async () => {
  jest.mocked(isRunningInExpoGo).mockReturnValue(false);
  jest.mocked(setNotificationChannelAsync).mockResolvedValue(null);
  const { db } = await openMigratedDb();
  await setSettings(db, { reminders: mealsOn });
  jest.mocked(cancelAllScheduledNotificationsAsync).mockRejectedValueOnce(new Error('broken'));
  await expect(syncReminders(db, { force: true })).rejects.toThrow('broken');
  await syncReminders(db, { force: true });
  expect(scheduleNotificationAsync).toHaveBeenCalledTimes(3);
});

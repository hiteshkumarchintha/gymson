import type { PlannedReminder } from '@/domain/reminders';

/** A web page cannot schedule notifications for when it is closed, so reminders are for phones only. */
export type ReminderPermission = 'granted' | 'denied' | 'undetermined' | 'unsupported';
export const getReminderPermission = async (): Promise<ReminderPermission> => 'unsupported';
export const requestReminderPermission = async (): Promise<ReminderPermission> => 'unsupported';
export const scheduleReminders = async (_reminders: PlannedReminder[]): Promise<void> => {};

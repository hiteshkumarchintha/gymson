import * as BackgroundTask from 'expo-background-task';
import { openDatabaseAsync } from 'expo-sqlite';
import * as TaskManager from 'expo-task-manager';

import { MIGRATIONS } from '@/db/migrations';
import { CHECK_INTERVAL_DAYS, updateFoundationIfDue } from '@/services/dataset-updates';

const TASK = 'gymson-dataset-update';

// Must run when this file loads, because the system can start the app just for this task.
TaskManager.defineTask(TASK, async () => {
  try {
    const db = await openDatabaseAsync('gymson.db');
    try {
      const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
      // After an app update the schema is upgraded when the app opens, never from here.
      if (row?.user_version === MIGRATIONS.length) await updateFoundationIfDue(db);
    } finally {
      await db.closeAsync();
    }
    return BackgroundTask.BackgroundTaskResult.Success;
  } catch {
    return BackgroundTask.BackgroundTaskResult.Failed;
  }
});

/** The system picks the exact time, and may skip it. Opening the app catches up. */
export async function registerBackgroundUpdates(): Promise<void> {
  if (await TaskManager.isTaskRegisteredAsync(TASK)) return;
  await BackgroundTask.registerTaskAsync(TASK, { minimumInterval: CHECK_INTERVAL_DAYS * 24 * 60 });
}

export async function backgroundUpdatesAvailable(): Promise<boolean> {
  return (await BackgroundTask.getStatusAsync()) === BackgroundTask.BackgroundTaskStatus.Available;
}

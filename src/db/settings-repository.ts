import type { SQLiteDatabase } from 'expo-sqlite';

import { write } from '@/db/write';

export type SettingKey =
  | 'theme'
  | 'reminders'
  | 'usdaApiKey'
  | 'datasetLastCheck'
  | 'datasetLastSuccess'
  | 'datasetLastError'
  | 'foodSetupError'
  | 'lastBackup'
  | 'lastRestore'
  | 'calorieCheckInDismissed';

export async function getSetting(db: SQLiteDatabase, key: SettingKey): Promise<string | null> {
  const row = await db.getFirstAsync<{ value: string }>('SELECT value FROM settings WHERE key = ?', key);
  return row?.value ?? null;
}

/** null removes the setting. */
export function setSettings(db: SQLiteDatabase, values: Partial<Record<SettingKey, string | null>>) {
  return write(db, async () => {
    for (const [key, value] of Object.entries(values)) {
      if (value === null) await db.runAsync('DELETE FROM settings WHERE key = ?', key);
      else await db.runAsync('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)', key, value);
    }
  });
}

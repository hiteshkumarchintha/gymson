import type { SQLiteDatabase } from 'expo-sqlite';

import { installBundledFoods } from '@/db/dataset-repository';
import { getSetting, setSettings } from '@/db/settings-repository';

/** Installs the bundled USDA foods if needed. A failure is saved so search can offer a retry. */
export async function setUpFoods(db: SQLiteDatabase): Promise<void> {
  try {
    await installBundledFoods(db);
    if (await getSetting(db, 'foodSetupError')) await setSettings(db, { foodSetupError: null });
  } catch (error) {
    console.warn(error);
    await setSettings(db, { foodSetupError: new Date().toISOString() }).catch(console.warn);
  }
}

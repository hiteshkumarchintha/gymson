import type { SQLiteDatabase } from 'expo-sqlite';

import { installDataset, toDatasetRow } from '@/db/dataset-repository';
import { getSetting, setSettings } from '@/db/settings-repository';
import {
  downloadFoundation,
  latestFoundationVersion,
  parseFoundationRecord,
  resolveApiKey,
  UsdaError,
  type FoundationRecord,
} from '@/services/usda-api';

export const FOUNDATION_SOURCE = 'USDA FoodData Central – Foundation Foods';
export const CHECK_INTERVAL_DAYS = 7;
const DAY_MS = 86_400_000;
/** Guards against a partial download replacing a good dataset. */
const MIN_FOODS = 200;
const MIN_VALID_SHARE = 0.75;

/** Validates a whole download. Throws instead of returning anything doubtful. */
export function validateFoundation(items: unknown[]): FoundationRecord[] {
  const records = new Map<string, FoundationRecord>();
  for (const item of items) {
    const record = parseFoundationRecord(item);
    if (record) records.set(record.id, record);
  }
  if (records.size < MIN_FOODS || records.size < items.length * MIN_VALID_SHARE) {
    throw new UsdaError('The downloaded food data did not pass validation, so it was not installed.');
  }
  return [...records.values()];
}

export type UpdateResult = { status: 'updated' | 'current'; version: string };

let running: Promise<UpdateResult> | null = null;

/**
 * Checks USDA for a newer Foundation Foods release and installs it. On any failure the
 * installed foods stay as they are and the reason is saved for Advanced settings.
 */
export function updateFoundation(db: SQLiteDatabase): Promise<UpdateResult> {
  running ??= runUpdate(db).finally(() => {
    running = null;
  });
  return running;
}

async function runUpdate(db: SQLiteDatabase): Promise<UpdateResult> {
  const checkedAt = new Date().toISOString();
  try {
    const apiKey = resolveApiKey(await getSetting(db, 'usdaApiKey'));
    const installed = await db.getFirstAsync<{ version: string }>(
      'SELECT MAX(version) AS version FROM datasets WHERE source = ?',
      FOUNDATION_SOURCE,
    );
    const latest = await latestFoundationVersion(apiKey);
    const isNew = !installed?.version || latest > installed.version;
    if (isNew) {
      const records = validateFoundation(await downloadFoundation(apiKey));
      await installDataset(db, {
        source: FOUNDATION_SOURCE,
        version: latest,
        license: 'CC0 1.0 (public domain)',
        chunks: [JSON.stringify(records.map(toDatasetRow))],
      });
    }
    await setSettings(db, {
      datasetLastCheck: checkedAt,
      datasetLastError: null,
      ...(isNew ? { datasetLastSuccess: checkedAt } : {}),
    });
    return { status: isNew ? 'updated' : 'current', version: latest };
  } catch (error) {
    const message = error instanceof UsdaError ? error.message : 'The update could not be installed.';
    await setSettings(db, { datasetLastCheck: checkedAt, datasetLastError: `${checkedAt}|${message}` });
    throw error instanceof UsdaError ? error : new UsdaError(message);
  }
}

export function nextCheck(lastCheck: string | null): Date {
  return lastCheck ? new Date(Date.parse(lastCheck) + CHECK_INTERVAL_DAYS * DAY_MS) : new Date();
}

/** Weekly check. Used when the app opens and by the background task. */
export async function updateFoundationIfDue(db: SQLiteDatabase): Promise<void> {
  if (nextCheck(await getSetting(db, 'datasetLastCheck')) > new Date()) return;
  // The failure is already recorded, and the next check will try again.
  await updateFoundation(db).catch(() => undefined);
}

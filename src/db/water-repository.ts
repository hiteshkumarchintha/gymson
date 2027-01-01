import type { SQLiteDatabase } from 'expo-sqlite';

import { write } from '@/db/write';
import type { DayKey } from '@/domain/dates';

export type WaterEntry = { id: number; ml: number; loggedAt: string };

export async function getWaterTotal(db: SQLiteDatabase, day: DayKey): Promise<number> {
  const row = await db.getFirstAsync<{ total: number }>(
    'SELECT COALESCE(SUM(ml), 0) AS total FROM water_log WHERE day = ?',
    day,
  );
  return row?.total ?? 0;
}

export function getWaterEntries(db: SQLiteDatabase, day: DayKey): Promise<WaterEntry[]> {
  return db.getAllAsync<WaterEntry>(
    'SELECT id, ml, logged_at AS loggedAt FROM water_log WHERE day = ? ORDER BY logged_at, id',
    day,
  );
}

/** Totals for earlier days that have entries, newest first. */
export function getWaterHistory(db: SQLiteDatabase, before: DayKey, limit: number) {
  return db.getAllAsync<{ day: DayKey; total: number }>(
    'SELECT day, SUM(ml) AS total FROM water_log WHERE day < ? GROUP BY day ORDER BY day DESC LIMIT ?',
    before,
    limit,
  );
}

export function addWater(db: SQLiteDatabase, day: DayKey, ml: number) {
  return write(db, () =>
    db.runAsync('INSERT INTO water_log (day, ml, logged_at) VALUES (?, ?, ?)', day, ml, new Date().toISOString()),
  );
}

export function updateWater(db: SQLiteDatabase, id: number, ml: number) {
  return write(db, () => db.runAsync('UPDATE water_log SET ml = ? WHERE id = ?', ml, id));
}

export function deleteWater(db: SQLiteDatabase, id: number) {
  return write(db, () => db.runAsync('DELETE FROM water_log WHERE id = ?', id));
}

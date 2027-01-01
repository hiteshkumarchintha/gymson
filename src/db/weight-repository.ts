import type { SQLiteDatabase } from 'expo-sqlite';

import { write } from '@/db/write';
import type { DayKey } from '@/domain/dates';

export type WeightEntry = { id: number; day: DayKey; kg: number };

/** Newest first. */
export function getWeights(db: SQLiteDatabase): Promise<WeightEntry[]> {
  return db.getAllAsync<WeightEntry>('SELECT id, day, kg FROM weight_entries ORDER BY day DESC, logged_at DESC, id DESC');
}

export async function latestWeight(db: SQLiteDatabase): Promise<number | null> {
  const row = await db.getFirstAsync<{ kg: number }>(
    'SELECT kg FROM weight_entries ORDER BY day DESC, logged_at DESC, id DESC LIMIT 1',
  );
  return row?.kg ?? null;
}

/** Call inside `write`. */
export async function insertWeight(db: SQLiteDatabase, day: DayKey, kg: number, now: Date) {
  await db.runAsync('INSERT INTO weight_entries (day, kg, logged_at) VALUES (?, ?, ?)', day, kg, now.toISOString());
}

/** The profile always shows the latest weigh-in. Targets never change here. */
async function syncProfileWeight(db: SQLiteDatabase) {
  const kg = await latestWeight(db);
  if (kg !== null) await db.runAsync('UPDATE profile SET weight_kg = ? WHERE id = 1', kg);
}

export function addWeight(db: SQLiteDatabase, day: DayKey, kg: number) {
  return write(db, async () => {
    await insertWeight(db, day, kg, new Date());
    await syncProfileWeight(db);
  });
}

export function updateWeight(db: SQLiteDatabase, { id, day, kg }: WeightEntry) {
  return write(db, async () => {
    await db.runAsync('UPDATE weight_entries SET day = ?, kg = ? WHERE id = ?', day, kg, id);
    await syncProfileWeight(db);
  });
}

export function deleteWeight(db: SQLiteDatabase, id: number) {
  return write(db, async () => {
    await db.runAsync('DELETE FROM weight_entries WHERE id = ?', id);
    await syncProfileWeight(db);
  });
}

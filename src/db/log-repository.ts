import type { SQLiteDatabase } from 'expo-sqlite';

import type { Food } from '@/db/food-repository';
import { NUTRIENT_COLUMN_NAMES, NUTRIENT_SELECT, nutrientValues } from '@/db/nutrient-columns';
import { write } from '@/db/write';
import type { DayKey } from '@/domain/dates';
import type { Preparation } from '@/domain/food-names';
import { nutrientsForGrams, type Nutrients } from '@/domain/nutrition';

export const MEALS = ['breakfast', 'lunch', 'dinner', 'snacks'] as const;
export type Meal = (typeof MEALS)[number];
export const isMeal = (value: unknown): value is Meal => MEALS.includes(value as Meal);

export type FoodLogEntry = Nutrients & {
  id: number;
  day: DayKey;
  meal: Meal;
  foodId: number | null;
  foodName: string;
  preparation: Preparation | null;
  grams: number;
};

const SELECT = `SELECT id, day, meal, food_id AS foodId, food_name AS foodName, preparation, grams, ${NUTRIENT_SELECT}
  FROM food_log`;

export function getFoodLog(db: SQLiteDatabase, day: DayKey): Promise<FoodLogEntry[]> {
  return db.getAllAsync<FoodLogEntry>(`${SELECT} WHERE day = ? ORDER BY logged_at, id`, day);
}

export function getFoodLogRange(db: SQLiteDatabase, from: DayKey, to: DayKey): Promise<FoodLogEntry[]> {
  return db.getAllAsync<FoodLogEntry>(`${SELECT} WHERE day BETWEEN ? AND ? ORDER BY day, logged_at, id`, from, to);
}

export function getLogEntry(db: SQLiteDatabase, id: number): Promise<FoodLogEntry | null> {
  return db.getFirstAsync<FoodLogEntry>(`${SELECT} WHERE id = ?`, id);
}

type NewEntry = Omit<FoodLogEntry, 'id'>;

async function insertEntry(db: SQLiteDatabase, entry: NewEntry) {
  await db.runAsync(
    `INSERT INTO food_log (day, meal, food_id, food_name, preparation, grams, logged_at, ${NUTRIENT_COLUMN_NAMES})
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    entry.day,
    entry.meal,
    entry.foodId,
    entry.foodName,
    entry.preparation,
    entry.grams,
    new Date().toISOString(),
    ...nutrientValues(entry),
  );
}

/** Logs foods with a snapshot of their nutrients, so later food changes never alter the entry. */
export function logFoods(db: SQLiteDatabase, day: DayKey, meal: Meal, items: { food: Food; grams: number }[]) {
  const entries = items.map(({ food, grams }) => ({
    ...nutrientsForGrams(food, grams),
    day,
    meal,
    foodId: food.id,
    foodName: food.brand ? `${food.name} (${food.brand})` : food.name,
    preparation: food.preparation,
    grams,
  }));
  return write(db, async () => {
    for (const entry of entries) await insertEntry(db, entry);
  });
}

/** Changes the amount or meal. Nutrients scale from the entry's own snapshot, not from the food today. */
export function updateLogEntry(db: SQLiteDatabase, entry: FoodLogEntry, change: { grams: number; meal: Meal }) {
  const nutrients = nutrientsForGrams(snapshotPer100g(entry), change.grams);
  return write(db, () =>
    db.runAsync(
      `UPDATE food_log SET grams = ?, meal = ?, kcal = ?, protein = ?, carbs = ?, fat = ?, fiber = ?,
              sugar = ?, added_sugar = ?, saturated_fat = ?
       WHERE id = ?`,
      change.grams,
      change.meal,
      ...nutrientValues(nutrients),
      entry.id,
    ),
  );
}

/** The per-100 g values an entry was logged with. */
export function snapshotPer100g(entry: FoodLogEntry): Nutrients {
  const per100 = (value: number | null) => (value === null ? null : (value / entry.grams) * 100);
  return {
    kcal: per100(entry.kcal),
    protein: per100(entry.protein),
    carbs: per100(entry.carbs),
    fat: per100(entry.fat),
    fiber: per100(entry.fiber),
    sugar: per100(entry.sugar),
    addedSugar: per100(entry.addedSugar),
    saturatedFat: per100(entry.saturatedFat),
  };
}

export function deleteLogEntry(db: SQLiteDatabase, id: number) {
  return write(db, () => db.runAsync('DELETE FROM food_log WHERE id = ?', id));
}

/** The most recent earlier day on which this meal was logged. */
export async function previousMealDay(db: SQLiteDatabase, day: DayKey, meal: Meal): Promise<DayKey | null> {
  const row = await db.getFirstAsync<{ day: DayKey | null }>(
    'SELECT MAX(day) AS day FROM food_log WHERE meal = ? AND day < ?',
    meal,
    day,
  );
  return row?.day ?? null;
}

/** Adds new entries copied from another day. The originals stay as they are. */
export async function copyMeal(db: SQLiteDatabase, meal: Meal, from: DayKey, to: DayKey): Promise<number> {
  const entries = (await getFoodLog(db, from)).filter((entry) => entry.meal === meal);
  await write(db, async () => {
    for (const entry of entries) await insertEntry(db, { ...entry, day: to });
  });
  return entries.length;
}

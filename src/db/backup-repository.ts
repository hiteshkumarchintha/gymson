import type { SQLiteDatabase } from 'expo-sqlite';

import { MIGRATIONS } from '@/db/migrations';
import { searchTextSql } from '@/db/food-repository';
import { write } from '@/db/write';
import { BackupError, type Backup, type BackupRow, type BackupValue } from '@/domain/backup-format';

const NUTRIENTS = ['kcal', 'protein', 'carbs', 'fat', 'fiber', 'sugar', 'added_sugar', 'saturated_fat'];

/** Everything a backup holds. Anything not listed here is rejected on restore. */
const COLUMNS = {
  settings: ['key', 'value'],
  profile: ['id', 'sex', 'age_years', 'height_cm', 'weight_kg', 'target_weight_kg', 'activity', 'objective'],
  targets: ['effective_from', 'kcal', 'protein', 'carbs', 'fat', 'fiber', 'water_ml'],
  foods: [
    'id', 'name', 'kind', 'preparation', 'brand', 'category', 'aliases', 'serving_grams', 'yield_grams',
    'label_photo_uri', 'variant_key', 'source_record_id', 'source_version', 'archived', ...NUTRIENTS,
  ],
  recipe_ingredients: ['recipe_id', 'food_id', 'grams'],
  saved_meals: ['id', 'name'],
  saved_meal_items: ['saved_meal_id', 'food_id', 'grams'],
  food_log: ['id', 'day', 'meal', 'food_id', 'food_name', 'preparation', 'grams', 'logged_at', ...NUTRIENTS],
  water_log: ['id', 'day', 'ml', 'logged_at'],
  weight_entries: ['id', 'day', 'kg', 'logged_at'],
} as const satisfies Record<string, readonly string[]>;
type Table = keyof typeof COLUMNS;

/** Columns that say where a dataset food came from, added to each backed-up food. */
const SOURCE_COLUMNS = ['source', 'dataset_version', 'license'];

/** Personal settings worth moving to another device. The API key is a secret, so it stays out. */
const PORTABLE_SETTINGS = ['theme', 'reminders'];

/**
 * Collects all personal data. USDA foods are included only when something refers to them;
 * the rest ship with the app.
 */
export async function createBackup(db: SQLiteDatabase): Promise<Backup> {
  const read = (table: Table, where = '') =>
    db.getAllAsync<BackupRow>(`SELECT ${COLUMNS[table].join(', ')} FROM ${table} ${where} ORDER BY rowid`);
  const foodColumns = COLUMNS.foods.map((column) => `foods.${column}`).join(', ');
  return {
    schemaVersion: MIGRATIONS.length,
    createdAt: new Date().toISOString(),
    data: {
      settings: await read('settings', `WHERE key IN (${PORTABLE_SETTINGS.map((key) => `'${key}'`).join(', ')})`),
      profile: await read('profile'),
      targets: await read('targets'),
      foods: await db.getAllAsync<BackupRow>(
        `SELECT ${foodColumns}, datasets.source, datasets.version AS dataset_version, datasets.license
         FROM foods LEFT JOIN datasets ON datasets.id = foods.dataset_id
         WHERE dataset_id IS NULL OR foods.id IN (
           SELECT food_id FROM food_log UNION SELECT food_id FROM recipe_ingredients UNION SELECT food_id FROM saved_meal_items
         ) ORDER BY foods.id`,
      ),
      recipe_ingredients: await read('recipe_ingredients'),
      saved_meals: await read('saved_meals'),
      saved_meal_items: await read('saved_meal_items'),
      food_log: await read('food_log'),
      water_log: await read('water_log'),
      weight_entries: await read('weight_entries'),
    },
  };
}

export type BackupSummary = { foods: number; logEntries: number; weights: number; hasProfile: boolean };
export function summarizeBackup({ data }: Backup): BackupSummary {
  return {
    foods: data.foods?.filter((food) => food.source === null).length ?? 0,
    logEntries: data.food_log?.length ?? 0,
    weights: data.weight_entries?.length ?? 0,
    hasProfile: (data.profile?.length ?? 0) === 1,
  };
}

/**
 * Replaces all personal data with the backup, in one transaction. Any invalid row rolls
 * everything back, leaving the current data as it was.
 */
export async function restoreBackup(db: SQLiteDatabase, backup: Backup): Promise<void> {
  const rowsOf = (table: Table): BackupRow[] => {
    const rows = backup.data[table];
    const allowed = new Set<string>([...COLUMNS[table], ...(table === 'foods' ? SOURCE_COLUMNS : [])]);
    if (!rows || rows.some((row) => Object.keys(row).some((column) => !allowed.has(column)))) {
      throw new BackupError('This backup file has missing or unexpected contents.');
    }
    return rows;
  };
  const tables = Object.fromEntries((Object.keys(COLUMNS) as Table[]).map((table) => [table, rowsOf(table)])) as Record<
    Table,
    BackupRow[]
  >;
  if (tables.profile.length !== 1) throw new BackupError('This backup has no profile, so it cannot be restored.');

  const insert = (table: Table, row: BackupRow, replace: BackupRow = {}) => {
    const values = { ...row, ...replace };
    const columns = Object.keys(values);
    return db.runAsync(
      `INSERT INTO ${table} (${columns.join(', ')}) VALUES (${columns.map(() => '?').join(', ')})`,
      ...Object.values(values),
    );
  };

  try {
    await write(db, async () => {
      for (const table of [
        'food_log', 'water_log', 'weight_entries', 'saved_meal_items', 'saved_meals', 'recipe_ingredients',
        'food_recents', 'targets', 'profile',
      ]) {
        await db.runAsync(`DELETE FROM ${table}`);
      }
      await db.runAsync('DELETE FROM foods WHERE dataset_id IS NULL');
      for (const key of PORTABLE_SETTINGS) await db.runAsync('DELETE FROM settings WHERE key = ?', key);

      // Ids differ between devices, so references are rewritten through this map.
      const foodIds = new Map<BackupValue, number>();
      for (const { id, source, dataset_version, license, ...food } of tables.foods) {
        foodIds.set(id, await restoreFood(db, food, { source, version: dataset_version, license }));
      }
      const mapFood = (id: BackupValue): number | null => {
        if (id === null) return null;
        const mapped = foodIds.get(id);
        if (mapped === undefined) throw new BackupError('This backup refers to a food it does not contain.');
        return mapped;
      };

      for (const row of tables.settings) {
        if (PORTABLE_SETTINGS.includes(String(row.key))) await insert('settings', row);
      }
      for (const table of ['profile', 'targets', 'saved_meals', 'water_log', 'weight_entries'] as const) {
        for (const row of tables[table]) await insert(table, row);
      }
      for (const row of tables.recipe_ingredients) {
        await insert('recipe_ingredients', row, { recipe_id: mapFood(row.recipe_id), food_id: mapFood(row.food_id) });
      }
      for (const table of ['saved_meal_items', 'food_log'] as const) {
        for (const row of tables[table]) await insert(table, row, { food_id: mapFood(row.food_id) });
      }
    });
  } catch (error) {
    if (error instanceof BackupError) throw error;
    throw new BackupError('This backup contains invalid records. Nothing was changed.');
  }
}

async function restoreFood(
  db: SQLiteDatabase,
  food: BackupRow,
  dataset: { source: BackupValue; version: BackupValue; license: BackupValue },
): Promise<number> {
  let datasetId: number | null = null;
  if (dataset.source !== null) {
    const existing = await db.getFirstAsync<{ id: number }>(
      `SELECT foods.id FROM foods JOIN datasets ON datasets.id = foods.dataset_id
       WHERE datasets.source = ? AND source_record_id = ?`,
      dataset.source,
      food.source_record_id,
    );
    if (existing) return existing.id;
    await db.runAsync(
      'INSERT OR IGNORE INTO datasets (source, version, license, installed_at) VALUES (?, ?, ?, ?)',
      dataset.source,
      dataset.version,
      dataset.license,
      new Date().toISOString(),
    );
    const row = await db.getFirstAsync<{ id: number }>(
      'SELECT id FROM datasets WHERE source = ? AND version = ?',
      dataset.source,
      dataset.version,
    );
    datasetId = row?.id ?? null;
  }
  const values: BackupRow = { ...food, dataset_id: datasetId };
  const columns = Object.keys(values);
  const { lastInsertRowId } = await db.runAsync(
    `INSERT INTO foods (${columns.join(', ')}) VALUES (${columns.map(() => '?').join(', ')})`,
    ...Object.values(values),
  );
  await db.runAsync(
    `UPDATE foods SET search_text = ${searchTextSql(
      "name || ' ' || COALESCE(brand, '') || ' ' || COALESCE(category, '') || ' ' || COALESCE(aliases, '') || ' ' || COALESCE(preparation, '')",
    )} WHERE id = ?`,
    lastInsertRowId,
  );
  return lastInsertRowId;
}

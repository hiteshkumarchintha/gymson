import type { SQLiteDatabase } from 'expo-sqlite';

import bundledReleases from '@/data/usda-releases.json';
import { searchTextSql } from '@/db/food-repository';
import { nutrientValues } from '@/db/nutrient-columns';
import { write } from '@/db/write';
import { preparationFromName, variantKey } from '@/domain/food-names';
import type { Nutrients } from '@/domain/nutrition';

export type Dataset = { id: number; source: string; version: string; license: string; installedAt: string; foods: number };

/** Installed releases that still supply foods, newest first. */
export function getDatasets(db: SQLiteDatabase): Promise<Dataset[]> {
  return db.getAllAsync<Dataset>(
    `SELECT datasets.id, source, version, license, installed_at AS installedAt, COUNT(foods.id) AS foods
     FROM datasets JOIN foods ON foods.dataset_id = datasets.id AND archived = 0
     GROUP BY datasets.id ORDER BY version DESC`,
  );
}

/**
 * One food as stored in src/data/usda-foods.json:
 * [record id, name, category, preparation, variant key, aliases, kcal, protein, carbs, fat, fiber, sugar, added sugar, saturated fat]
 */
export type DatasetRow = (string | number | null)[];

export function toDatasetRow(record: { id: string; name: string; category: string | null; nutrients: Nutrients }): DatasetRow {
  const preparation = preparationFromName(record.name, record.category);
  return [
    record.id,
    record.name,
    record.category,
    preparation,
    preparation && variantKey(record.name),
    null,
    ...nutrientValues(record.nutrients),
  ];
}

const field = (index: number) => `json_extract(value, '$[${index}]')`;
const SEARCH_TEXT = searchTextSql(
  [field(1), field(2), field(5), field(3)].map((sql) => `COALESCE(${sql}, '')`).join(` || ' ' || `),
);

/**
 * Installs a release in one transaction, so a failure leaves the previous one in place.
 * Records missing from the new release are hidden, not deleted: logs, recipes and saved
 * meals may still refer to them. Food log snapshots are never touched.
 */
export function installDataset(
  db: SQLiteDatabase,
  release: { source: string; version: string; license: string; chunks: string[] },
): Promise<void> {
  return write(db, async () => {
    const { lastInsertRowId: datasetId } = await db.runAsync(
      'INSERT INTO datasets (source, version, license, installed_at) VALUES (?, ?, ?, ?)',
      release.source,
      release.version,
      release.license,
      new Date().toISOString(),
    );
    await db.runAsync(
      `UPDATE foods SET archived = 1, dataset_id = ?
       WHERE dataset_id IN (SELECT id FROM datasets WHERE source = ? AND id <> ?)`,
      datasetId,
      release.source,
      datasetId,
    );
    for (const chunk of release.chunks) {
      await db.runAsync(
        `INSERT INTO foods (dataset_id, kind, source_record_id, name, category, preparation, variant_key, aliases,
           kcal, protein, carbs, fat, fiber, sugar, added_sugar, saturated_fat, search_text)
         SELECT ?, 'verified', ${Array.from({ length: 14 }, (_, index) => field(index)).join(', ')}, ${SEARCH_TEXT}
         FROM json_each(?) WHERE true
         ON CONFLICT (dataset_id, source_record_id) DO UPDATE SET
           archived = 0, name = excluded.name, category = excluded.category, preparation = excluded.preparation,
           variant_key = excluded.variant_key, aliases = excluded.aliases, kcal = excluded.kcal,
           protein = excluded.protein, carbs = excluded.carbs, fat = excluded.fat, fiber = excluded.fiber,
           sugar = excluded.sugar, added_sugar = excluded.added_sugar, saturated_fat = excluded.saturated_fat,
           search_text = excluded.search_text`,
        datasetId,
        chunk,
      );
    }
  });
}

/** Installs the USDA foods that ship with the app, unless that release or a newer one is present. */
export async function installBundledFoods(
  db: SQLiteDatabase,
  // Loaded on demand: this 2 MB file is only needed on first launch and after app updates.
  load = async () => (await import('@/data/usda-foods.json')).default,
): Promise<void> {
  const installed = await db.getAllAsync<{ source: string; version: string }>('SELECT source, version FROM datasets');
  const isCurrent = (source: string, version: string) =>
    installed.some((dataset) => dataset.source === source && dataset.version >= version);
  if (bundledReleases.every(({ source, version }) => isCurrent(source, version))) return;
  for (const release of await load()) {
    if (!isCurrent(release.source, release.version)) await installDataset(db, release);
  }
}

export type OnlineFood = Nutrients & {
  recordId: string;
  name: string;
  brand: string | null;
  category: string | null;
  servingGrams: number | null;
  publishedOn: string;
};

export const BRANDED_SOURCE = 'USDA FoodData Central – Branded Foods';

/** Keeps a food found online, so it works offline from then on. Returns its local id. */
export function saveOnlineFood(db: SQLiteDatabase, food: OnlineFood): Promise<number> {
  return write(db, async () => {
    await db.runAsync(
      `INSERT OR IGNORE INTO datasets (source, version, license, installed_at) VALUES (?, 'online', 'CC0 1.0 (public domain)', ?)`,
      BRANDED_SOURCE,
      new Date().toISOString(),
    );
    const row = await db.getFirstAsync<{ id: number }>(
      `INSERT INTO foods (dataset_id, kind, source_record_id, source_version, name, brand, category, serving_grams,
         kcal, protein, carbs, fat, fiber, sugar, added_sugar, saturated_fat, search_text)
       SELECT id, 'packaged', ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14,
         ${searchTextSql("?3 || ' ' || COALESCE(?4, '') || ' ' || COALESCE(?5, '')")}
       FROM datasets WHERE source = ?15
       ON CONFLICT (dataset_id, source_record_id) DO UPDATE SET archived = 0
       RETURNING id`,
      food.recordId,
      food.publishedOn,
      food.name,
      food.brand,
      food.category,
      food.servingGrams,
      ...nutrientValues(food),
      BRANDED_SOURCE,
    );
    if (!row) throw new Error('The food could not be saved');
    return row.id;
  });
}

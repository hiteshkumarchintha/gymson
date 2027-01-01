import type { SQLiteBindValue, SQLiteDatabase } from 'expo-sqlite';

import { NUTRIENT_COLUMN_NAMES, NUTRIENT_SELECT, nutrientValues } from '@/db/nutrient-columns';
import { write } from '@/db/write';
import { searchTerms, variantKey, type Preparation } from '@/domain/food-names';
import { recipePer100g, type Nutrients } from '@/domain/nutrition';

export type FoodKind = 'verified' | 'custom' | 'recipe' | 'packaged';

/** Nutrients are per 100 g. */
export type Food = Nutrients & {
  id: number;
  name: string;
  kind: FoodKind;
  preparation: Preparation | null;
  brand: string | null;
  category: string | null;
  servingGrams: number | null;
  yieldGrams: number | null;
  variantKey: string | null;
  /** null for foods the user created. */
  source: string | null;
  sourceVersion: string | null;
  sourceRecordId: string | null;
};

const SELECT = `SELECT foods.id, name, kind, preparation, brand, category, serving_grams AS servingGrams,
    yield_grams AS yieldGrams, variant_key AS variantKey, datasets.source,
    COALESCE(source_version, datasets.version) AS sourceVersion, source_record_id AS sourceRecordId, ${NUTRIENT_SELECT}
  FROM foods LEFT JOIN datasets ON datasets.id = foods.dataset_id`;

/** SQL that turns an expression into search text: lowercase, punctuation as spaces, leading space. */
export const searchTextSql = (expression: string) =>
  `' ' || ${[',', '(', ')', '-', '/', '"', "''"].reduce((sql, mark) => `replace(${sql}, '${mark}', ' ')`, `lower(${expression})`)}`;

const escapeLike = (text: string) => text.replace(/[\\%_]/g, '\\$&');
const singular = (word: string) => (word.length > 3 && word.endsWith('s') ? word.slice(0, -1) : word);

export type FoodFilter = { kinds?: FoodKind[]; preparation?: Preparation | null; limit?: number };

function filterSql({ kinds, preparation }: FoodFilter) {
  const where = ['archived = 0'];
  const params: SQLiteBindValue[] = [];
  if (kinds) {
    where.push(`kind IN (${kinds.map(() => '?').join(', ')})`);
    params.push(...kinds);
  }
  if (preparation) {
    where.push('preparation = ?');
    params.push(preparation);
  }
  return { where, params };
}

/** Finds foods on this device. Foods you log often and foods you created come first. */
export function searchFoods(db: SQLiteDatabase, query: string, filter: FoodFilter = {}): Promise<Food[]> {
  const terms = searchTerms(query);
  const { where, params } = filterSql(filter);
  for (const options of terms) {
    const clauses = options.map((words) => {
      params.push(...words.map((word) => `% ${escapeLike(singular(word))}%`));
      return `(${words.map(() => "search_text LIKE ? ESCAPE '\\'").join(' AND ')})`;
    });
    where.push(`(${clauses.join(' OR ')})`);
  }
  // Rank names whose first part is the searched food ("Rice, white") above mere mentions.
  const leads = (terms[0] ?? []).map((words) => escapeLike(singular(words[0])));
  const text = escapeLike(query.trim().toLowerCase());
  const starts = leads.map(() => "lower(name) LIKE ? ESCAPE '\\'").join(' OR ') || 'NULL';
  return db.getAllAsync<Food>(
    `${SELECT}
     LEFT JOIN (SELECT food_id, COUNT(*) AS uses FROM food_log GROUP BY food_id) AS usage ON usage.food_id = foods.id
     WHERE ${where.join(' AND ')}
     ORDER BY usage.uses IS NULL, usage.uses DESC,
       foods.dataset_id IS NOT NULL,
       lower(name) = ? DESC,
       (lower(name) LIKE ? ESCAPE '\\' OR lower(name) LIKE ? ESCAPE '\\') DESC,
       (${starts}) DESC,
       length(name), name
     LIMIT ?`,
    ...params,
    query.trim().toLowerCase(),
    `${text},%`,
    `${text}s,%`,
    ...leads.map((lead) => `${lead}%`),
    filter.limit ?? 50,
  );
}

export function getFood(db: SQLiteDatabase, id: number): Promise<Food | null> {
  return db.getFirstAsync<Food>(`${SELECT} WHERE foods.id = ?`, id);
}

/** Foods you created, newest first. */
export function getFoodsByKind(db: SQLiteDatabase, kind: FoodKind): Promise<Food[]> {
  return db.getAllAsync<Food>(`${SELECT} WHERE archived = 0 AND kind = ? ORDER BY foods.id DESC LIMIT 200`, kind);
}

/** Recently logged or opened foods, newest first. */
export function getRecentFoods(db: SQLiteDatabase, limit: number): Promise<Food[]> {
  return db.getAllAsync<Food>(
    `${SELECT} JOIN (
       SELECT food_id, MAX(at) AS at FROM (
         SELECT food_id, logged_at AS at FROM food_log WHERE food_id IS NOT NULL
         UNION ALL SELECT food_id, opened_at FROM food_recents
       ) GROUP BY food_id
     ) AS recent ON recent.food_id = foods.id
     WHERE archived = 0 ORDER BY recent.at DESC LIMIT ?`,
    limit,
  );
}

export function getFrequentFoods(db: SQLiteDatabase, limit: number): Promise<Food[]> {
  return db.getAllAsync<Food>(
    `${SELECT} JOIN (
       SELECT food_id, COUNT(*) AS uses, MAX(logged_at) AS at FROM food_log WHERE food_id IS NOT NULL GROUP BY food_id
     ) AS usage ON usage.food_id = foods.id
     WHERE archived = 0 AND uses > 1 ORDER BY uses DESC, at DESC LIMIT ?`,
    limit,
  );
}

/** Exact names of common Indian foods in the USDA data, used as starting suggestions. */
export const STAPLE_NAMES = [
  'Rice, white, cooked, no added fat',
  'Idli',
  'Dosa, plain',
  'Upma',
  'Dal',
  'Sambar, vegetable stew',
  'Bread, chappatti or roti',
  'Yogurt, plain, whole milk',
  'Chicken curry',
  'Biryani with chicken',
  'Cheese, paneer',
  'Vada',
  'Chickpeas, from dried, no added fat',
  'Millet',
  'Palak Paneer',
  'Lentil curry',
];

export async function getStapleFoods(db: SQLiteDatabase): Promise<Food[]> {
  const foods = await db.getAllAsync<Food>(
    `${SELECT} WHERE archived = 0 AND kind = 'verified' AND name IN (${STAPLE_NAMES.map(() => '?').join(', ')})
     ORDER BY foods.id`,
    ...STAPLE_NAMES,
  );
  return STAPLE_NAMES.flatMap((name) => foods.find((food) => food.name === name) ?? []);
}

/** Other records of the same food with a different preparation state. */
export async function getVariants(db: SQLiteDatabase, food: Food): Promise<Food[]> {
  if (!food.variantKey || !food.preparation) return [];
  return db.getAllAsync<Food>(
    `${SELECT} WHERE archived = 0 AND variant_key = ? AND preparation IS NOT NULL AND preparation <> ?
     ORDER BY (foods.dataset_id IS ?) DESC, length(name) LIMIT 1`,
    food.variantKey,
    food.preparation,
    (await db.getFirstAsync<{ id: number | null }>('SELECT dataset_id AS id FROM foods WHERE id = ?', food.id))?.id ??
      null,
  );
}

export function markOpened(db: SQLiteDatabase, foodId: number) {
  return write(db, () =>
    db.runAsync('INSERT OR REPLACE INTO food_recents VALUES (?, ?)', foodId, new Date().toISOString()),
  );
}

export type FoodDraft = Nutrients & {
  name: string;
  kind: 'custom' | 'packaged';
  preparation: Preparation | null;
  brand: string | null;
  category: string | null;
  servingGrams: number | null;
  labelPhoto: string | null;
};

/** The photo can be large, so lists never load it. */
export async function getLabelPhoto(db: SQLiteDatabase, id: number): Promise<string | null> {
  const row = await db.getFirstAsync<{ uri: string | null }>('SELECT label_photo_uri AS uri FROM foods WHERE id = ?', id);
  return row?.uri ?? null;
}

const FOOD_SEARCH_TEXT = searchTextSql(
  "name || ' ' || COALESCE(brand, '') || ' ' || COALESCE(category, '') || ' ' || COALESCE(aliases, '') || ' ' || COALESCE(preparation, '')",
);

/** Creates or updates a food you own. Returns its id. */
export function saveFood(db: SQLiteDatabase, draft: FoodDraft, id?: number): Promise<number> {
  return write(db, async () => {
    const foodId = await upsertOwnFood(db, { ...draft, yieldGrams: null }, id);
    if (id !== undefined) await refreshRecipesUsing(db, id);
    return foodId;
  });
}

async function upsertOwnFood(
  db: SQLiteDatabase,
  food: Omit<FoodDraft, 'kind'> & { kind: FoodKind; yieldGrams: number | null },
  id?: number,
): Promise<number> {
  const values = [
    food.name,
    food.kind,
    food.preparation,
    food.brand,
    food.category,
    food.servingGrams,
    food.labelPhoto,
    food.yieldGrams,
    food.preparation ? variantKey(food.name) : null,
    ...nutrientValues(food),
  ];
  const columns = `name, kind, preparation, brand, category, serving_grams, label_photo_uri, yield_grams, variant_key, ${NUTRIENT_COLUMN_NAMES}`;
  let foodId = id;
  if (foodId === undefined) {
    const result = await db.runAsync(
      `INSERT INTO foods (${columns}) VALUES (${values.map(() => '?').join(', ')})`,
      ...values,
    );
    foodId = result.lastInsertRowId;
  } else {
    // Dataset records are read-only.
    const result = await db.runAsync(
      `UPDATE foods SET (${columns}) = (${values.map(() => '?').join(', ')}) WHERE id = ? AND dataset_id IS NULL`,
      ...values,
      foodId,
    );
    if (result.changes === 0) throw new Error('This food cannot be edited');
  }
  await db.runAsync(`UPDATE foods SET search_text = ${FOOD_SEARCH_TEXT} WHERE id = ?`, foodId);
  return foodId;
}

/** Hides a food from search. Log entries, recipes and saved meals that use it keep working. */
export function archiveFood(db: SQLiteDatabase, id: number) {
  return write(db, () => db.runAsync('UPDATE foods SET archived = 1 WHERE id = ? AND dataset_id IS NULL', id));
}

export type Ingredient = { food: Food; grams: number };

async function foodsWithGrams(db: SQLiteDatabase, rows: { foodId: number; grams: number }[]): Promise<Ingredient[]> {
  const items = await Promise.all(rows.map(async ({ foodId, grams }) => ({ food: await getFood(db, foodId), grams })));
  return items.flatMap(({ food, grams }) => (food ? [{ food, grams }] : []));
}

export async function getIngredients(db: SQLiteDatabase, recipeId: number): Promise<Ingredient[]> {
  return foodsWithGrams(
    db,
    await db.getAllAsync('SELECT food_id AS foodId, grams FROM recipe_ingredients WHERE recipe_id = ? ORDER BY rowid', recipeId),
  );
}

/** Adds up repeated foods, since each food appears once per recipe or meal. */
export function mergeItems(items: Ingredient[]): Ingredient[] {
  const merged = new Map<number, Ingredient>();
  for (const item of items) {
    const existing = merged.get(item.food.id);
    merged.set(item.food.id, existing ? { ...item, grams: existing.grams + item.grams } : item);
  }
  return [...merged.values()];
}

const perHundred = (ingredients: Ingredient[], yieldGrams: number) =>
  recipePer100g(
    ingredients.map(({ food, grams }) => ({ per100g: food, grams })),
    yieldGrams,
  );

export function saveRecipe(
  db: SQLiteDatabase,
  recipe: { name: string; yieldGrams: number; ingredients: Ingredient[] },
  id?: number,
): Promise<number> {
  const ingredients = mergeItems(recipe.ingredients);
  const nutrients = perHundred(ingredients, recipe.yieldGrams);
  return write(db, async () => {
    const recipeId = await upsertOwnFood(
      db,
      {
        ...nutrients,
        name: recipe.name,
        kind: 'recipe',
        preparation: null,
        brand: null,
        category: null,
        servingGrams: null,
        labelPhoto: null,
        yieldGrams: recipe.yieldGrams,
      },
      id,
    );
    await db.runAsync('DELETE FROM recipe_ingredients WHERE recipe_id = ?', recipeId);
    for (const { food, grams } of ingredients) {
      await db.runAsync('INSERT INTO recipe_ingredients VALUES (?, ?, ?)', recipeId, food.id, grams);
    }
    return recipeId;
  });
}

/** Recipes follow corrections to your own foods. Entries already logged do not change. */
async function refreshRecipesUsing(db: SQLiteDatabase, foodId: number) {
  const recipes = await db.getAllAsync<{ id: number; yieldGrams: number }>(
    `SELECT id, yield_grams AS yieldGrams FROM foods
     WHERE yield_grams IS NOT NULL AND id IN (SELECT recipe_id FROM recipe_ingredients WHERE food_id = ?)`,
    foodId,
  );
  for (const { id, yieldGrams } of recipes) {
    const nutrients = perHundred(await getIngredients(db, id), yieldGrams);
    await db.runAsync(
      `UPDATE foods SET (${NUTRIENT_COLUMN_NAMES}) = (?, ?, ?, ?, ?, ?, ?, ?) WHERE id = ?`,
      ...nutrientValues(nutrients),
      id,
    );
  }
}

export type SavedMeal = { id: number; name: string; items: Ingredient[] };

export async function getSavedMeals(db: SQLiteDatabase): Promise<SavedMeal[]> {
  const meals = await db.getAllAsync<{ id: number; name: string }>('SELECT id, name FROM saved_meals ORDER BY name');
  return Promise.all(meals.map(async (meal) => ({ ...meal, items: await savedMealItems(db, meal.id) })));
}

export async function getSavedMeal(db: SQLiteDatabase, id: number): Promise<SavedMeal | null> {
  const meal = await db.getFirstAsync<{ id: number; name: string }>('SELECT id, name FROM saved_meals WHERE id = ?', id);
  return meal && { ...meal, items: await savedMealItems(db, id) };
}

async function savedMealItems(db: SQLiteDatabase, id: number) {
  return foodsWithGrams(
    db,
    await db.getAllAsync('SELECT food_id AS foodId, grams FROM saved_meal_items WHERE saved_meal_id = ? ORDER BY rowid', id),
  );
}

export function saveMeal(db: SQLiteDatabase, meal: { name: string; items: Ingredient[] }, id?: number) {
  return write(db, async () => {
    let mealId = id;
    if (mealId === undefined) {
      mealId = (await db.runAsync('INSERT INTO saved_meals (name) VALUES (?)', meal.name)).lastInsertRowId;
    } else {
      await db.runAsync('UPDATE saved_meals SET name = ? WHERE id = ?', meal.name, mealId);
      await db.runAsync('DELETE FROM saved_meal_items WHERE saved_meal_id = ?', mealId);
    }
    for (const { food, grams } of mergeItems(meal.items)) {
      await db.runAsync('INSERT INTO saved_meal_items VALUES (?, ?, ?)', mealId, food.id, grams);
    }
    return mealId;
  });
}

export function deleteSavedMeal(db: SQLiteDatabase, id: number) {
  return write(db, () => db.runAsync('DELETE FROM saved_meals WHERE id = ?', id));
}

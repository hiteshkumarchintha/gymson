import type { SQLiteDatabase } from 'expo-sqlite';

const NUTRIENT_COLUMNS = `
  kcal REAL CHECK (kcal >= 0),
  protein REAL CHECK (protein >= 0),
  carbs REAL CHECK (carbs >= 0),
  fat REAL CHECK (fat >= 0),
  fiber REAL CHECK (fiber >= 0),
  sugar REAL CHECK (sugar >= 0),
  added_sugar REAL CHECK (added_sugar >= 0),
  saturated_fat REAL CHECK (saturated_fat >= 0)`;

/**
 * Append only. Once a build has been shared, never edit an existing entry:
 * add a new one, so upgrades keep everyone's data.
 * Nutrient columns are nullable on purpose. NULL means unknown.
 */
export const MIGRATIONS: string[] = [
  `
  CREATE TABLE settings (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL);

  CREATE TABLE profile (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    sex TEXT NOT NULL CHECK (sex IN ('male', 'female')),
    age_years INTEGER NOT NULL,
    height_cm REAL NOT NULL,
    weight_kg REAL NOT NULL,
    target_weight_kg REAL NOT NULL,
    activity TEXT NOT NULL,
    objective TEXT NOT NULL
  );

  -- Dated, so past days keep the target that applied at the time.
  CREATE TABLE targets (
    effective_from TEXT PRIMARY KEY NOT NULL,
    kcal REAL NOT NULL, protein REAL NOT NULL, carbs REAL NOT NULL,
    fat REAL NOT NULL, fiber REAL NOT NULL, water_ml REAL NOT NULL
  );

  CREATE TABLE datasets (
    id INTEGER PRIMARY KEY,
    source TEXT NOT NULL,
    version TEXT NOT NULL,
    license TEXT NOT NULL,
    installed_at TEXT NOT NULL,
    UNIQUE (source, version)
  );

  -- Nutrients are per 100 g.
  CREATE TABLE foods (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL COLLATE NOCASE,
    kind TEXT NOT NULL CHECK (kind IN ('verified', 'custom', 'recipe', 'packaged')),
    preparation TEXT CHECK (preparation IN ('raw', 'cooked')),
    brand TEXT,
    serving_grams REAL CHECK (serving_grams > 0),
    label_photo_uri TEXT,
    dataset_id INTEGER REFERENCES datasets(id),
    source_record_id TEXT,
    archived INTEGER NOT NULL DEFAULT 0,
    ${NUTRIENT_COLUMNS},
    UNIQUE (dataset_id, source_record_id)
  );
  CREATE INDEX foods_name ON foods(name);

  CREATE TABLE recipe_ingredients (
    recipe_id INTEGER NOT NULL REFERENCES foods(id) ON DELETE CASCADE,
    food_id INTEGER NOT NULL REFERENCES foods(id),
    grams REAL NOT NULL CHECK (grams > 0),
    PRIMARY KEY (recipe_id, food_id)
  );

  CREATE TABLE saved_meals (id INTEGER PRIMARY KEY, name TEXT NOT NULL);
  CREATE TABLE saved_meal_items (
    saved_meal_id INTEGER NOT NULL REFERENCES saved_meals(id) ON DELETE CASCADE,
    food_id INTEGER NOT NULL REFERENCES foods(id),
    grams REAL NOT NULL CHECK (grams > 0),
    PRIMARY KEY (saved_meal_id, food_id)
  );

  -- Name and nutrients are a snapshot of what was eaten, so later changes to
  -- foods never rewrite history.
  CREATE TABLE food_log (
    id INTEGER PRIMARY KEY,
    day TEXT NOT NULL,
    meal TEXT NOT NULL CHECK (meal IN ('breakfast', 'lunch', 'dinner', 'snacks')),
    food_id INTEGER REFERENCES foods(id) ON DELETE SET NULL,
    food_name TEXT NOT NULL,
    preparation TEXT,
    grams REAL NOT NULL CHECK (grams > 0),
    logged_at TEXT NOT NULL,
    ${NUTRIENT_COLUMNS}
  );
  CREATE INDEX food_log_day ON food_log(day);

  CREATE TABLE water_log (
    id INTEGER PRIMARY KEY,
    day TEXT NOT NULL,
    ml REAL NOT NULL CHECK (ml > 0),
    logged_at TEXT NOT NULL
  );
  CREATE INDEX water_log_day ON water_log(day);

  CREATE TABLE weight_log (
    day TEXT PRIMARY KEY NOT NULL,
    kg REAL NOT NULL CHECK (kg > 0),
    logged_at TEXT NOT NULL
  );
  `,
  `
  ALTER TABLE foods ADD COLUMN category TEXT;
  ALTER TABLE foods ADD COLUMN aliases TEXT;
  -- Lowercase words with a leading space, so " egg" matches the start of a word.
  ALTER TABLE foods ADD COLUMN search_text TEXT NOT NULL DEFAULT '';
  -- Links raw and cooked records of the same food.
  ALTER TABLE foods ADD COLUMN variant_key TEXT;
  -- Publication date of the individual record, when the source gives one.
  ALTER TABLE foods ADD COLUMN source_version TEXT;
  -- Recipes only: weight of the finished dish.
  ALTER TABLE foods ADD COLUMN yield_grams REAL CHECK (yield_grams > 0);
  UPDATE foods SET search_text = ' ' || lower(name || ' ' || COALESCE(brand, ''));
  CREATE INDEX foods_variant ON foods(variant_key);
  CREATE INDEX food_log_food ON food_log(food_id);

  CREATE TABLE food_recents (
    food_id INTEGER PRIMARY KEY REFERENCES foods(id) ON DELETE CASCADE,
    opened_at TEXT NOT NULL
  );

  -- Replaces weight_log, which allowed only one weigh-in per day. The old table
  -- stays untouched so no data is ever dropped; nothing reads it any more.
  CREATE TABLE weight_entries (
    id INTEGER PRIMARY KEY,
    day TEXT NOT NULL,
    kg REAL NOT NULL CHECK (kg > 0),
    logged_at TEXT NOT NULL
  );
  CREATE INDEX weight_entries_day ON weight_entries(day);
  INSERT INTO weight_entries (day, kg, logged_at) SELECT day, kg, logged_at FROM weight_log;
  `,
];

export async function migrate(db: SQLiteDatabase): Promise<void> {
  await db.execAsync('PRAGMA foreign_keys = ON;');
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  const current = row?.user_version ?? 0;
  if (current > MIGRATIONS.length) {
    throw new Error('This data was created by a newer version of Gymson. Please update the app.');
  }
  for (let version = current; version < MIGRATIONS.length; version++) {
    await db.withTransactionAsync(async () => {
      await db.execAsync(MIGRATIONS[version]);
      await db.execAsync(`PRAGMA user_version = ${version + 1}`);
    });
  }
}

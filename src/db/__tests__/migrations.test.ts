import { MIGRATIONS, migrate } from '@/db/migrations';
import { openTestDb, openVersion1Db } from './test-db';

it('migrates a new database once and can run again safely', async () => {
  const { raw, db } = openTestDb();
  await migrate(db);
  await migrate(db);
  expect({ ...raw.prepare('PRAGMA user_version').get() }).toEqual({ user_version: MIGRATIONS.length });
});

it('refuses data from a newer app version', async () => {
  const { raw, db } = openTestDb();
  raw.exec('PRAGMA user_version = 999');
  await expect(migrate(db)).rejects.toThrow('newer version');
});

it('keeps version 1 data when upgrading', async () => {
  const { raw, db } = openVersion1Db();
  raw.exec(`INSERT INTO weight_log VALUES ('2026-12-30', 76.4, '2026-12-30T07:00:00Z');
    INSERT INTO foods (id, name, kind, kcal) VALUES (1, 'Test Food', 'custom', 130);
    INSERT INTO food_log (day, meal, food_id, food_name, grams, logged_at, kcal)
    VALUES ('2026-12-30', 'lunch', 1, 'Test Food', 150, '2026-12-30T12:00:00Z', 195);`);
  await migrate(db);
  expect({ ...raw.prepare('SELECT day, kg FROM weight_entries').get() }).toEqual({ day: '2026-12-30', kg: 76.4 });
  expect({ ...raw.prepare('SELECT COUNT(*) AS n FROM weight_log').get() }).toEqual({ n: 1 });
  expect({ ...raw.prepare('SELECT kcal FROM food_log').get() }).toEqual({ kcal: 195 });
  expect({ ...raw.prepare('SELECT search_text AS t FROM foods').get() }).toEqual({ t: ' test food ' });
});

it('leaves a failed migration unapplied', async () => {
  const { raw, db } = openVersion1Db();
  raw.exec('CREATE TABLE weight_entries (id INTEGER)');
  await expect(migrate(db)).rejects.toThrow();
  expect({ ...raw.prepare('PRAGMA user_version').get() }).toEqual({ user_version: 1 });
  expect(raw.prepare("SELECT name FROM pragma_table_info('foods') WHERE name = 'category'").get()).toBeUndefined();
});

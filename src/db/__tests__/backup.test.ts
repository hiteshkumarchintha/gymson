import { createBackup, restoreBackup, summarizeBackup } from '@/db/backup-repository';
import { installDataset, toDatasetRow } from '@/db/dataset-repository';
import { getFoodsByKind, getIngredients, getSavedMeals, saveFood, saveMeal, saveRecipe, searchFoods } from '@/db/food-repository';
import { getFoodLog, logFoods } from '@/db/log-repository';
import { MIGRATIONS } from '@/db/migrations';
import { getProfile, saveProfile } from '@/db/profile-repository';
import { getSetting, setSettings } from '@/db/settings-repository';
import { addWater, getWaterTotal } from '@/db/water-repository';
import { getWeights } from '@/db/weight-repository';
import { decodeBackup, encodeBackup, type Backup } from '@/domain/backup-format';
import type { Nutrients } from '@/domain/nutrition';
import { openMigratedDb } from './test-db';

const DAY = '2027-01-01';
const random = (count: number) => crypto.getRandomValues(new Uint8Array(count));
const nutrients: Nutrients = {
  kcal: 130, protein: 2.7, carbs: 28, fat: 0.3, fiber: null, sugar: null, addedSugar: null, saturatedFat: null,
};
const usda = (id: string) => ({
  source: 'USDA', version: '2026-01-01', license: 'CC0',
  chunks: [JSON.stringify([toDatasetRow({ id, name: 'Rice, white, cooked', category: null, nutrients })])],
});

async function seeded(kg: number) {
  const { db } = await openMigratedDb();
  await installDataset(db, usda('42'));
  await saveProfile(
    db,
    { sex: 'male', ageYears: 28, heightCm: 175, weightKg: kg, targetWeightKg: 72, activity: 'moderate', objective: 'loss' },
    { kcal: 2200, protein: 140, carbs: 230, fat: 65, fiber: 30, waterMl: 2500 },
  );
  return db;
}

async function source() {
  const db = await seeded(76.4);
  const [rice] = await searchFoods(db, 'rice');
  await saveFood(db, {
    ...nutrients, name: 'Chutney', kind: 'custom', preparation: null, brand: null, category: null, servingGrams: null, labelPhoto: 'data:image/jpeg;base64,AAAA',
  });
  const [chutney] = await getFoodsByKind(db, 'custom');
  await saveRecipe(db, { name: 'Curd rice', yieldGrams: 300, ingredients: [{ food: rice, grams: 200 }] });
  await saveMeal(db, { name: 'Lunch', items: [{ food: rice, grams: 220 }, { food: chutney, grams: 30 }] });
  await logFoods(db, DAY, 'lunch', [{ food: rice, grams: 220 }, { food: chutney, grams: 30 }]);
  await addWater(db, DAY, 750);
  await setSettings(db, { theme: 'dark', usdaApiKey: 'secret' });
  return db;
}

it.each(['', 'correct horse'])('restores everything on another device (password "%s")', async (password) => {
  const from = await source();
  const text = await encodeBackup(await createBackup(from), password, random);
  expect(text).not.toContain('secret');
  if (password) expect(text).not.toContain('Chutney');

  // A different device: other ids, its own data, and the USDA food already installed.
  const to = await seeded(99);
  await saveFood(to, {
    ...nutrients, name: 'Old food', kind: 'custom', preparation: null, brand: null, category: null, servingGrams: null, labelPhoto: null,
  });
  await addWater(to, DAY, 5000);
  const backup = await decodeBackup(text, password, MIGRATIONS.length);
  expect(summarizeBackup(backup)).toEqual({ foods: 2, logEntries: 2, weights: 1, hasProfile: true });
  await restoreBackup(to, backup);

  expect(await getProfile(to)).toEqual(await getProfile(from));
  const strip = (log: Awaited<ReturnType<typeof getFoodLog>>) => log.map(({ id, foodId, ...rest }) => rest);
  expect(strip(await getFoodLog(to, DAY))).toEqual(strip(await getFoodLog(from, DAY)));
  expect(await getWaterTotal(to, DAY)).toBe(750);
  expect((await getWeights(to)).map(({ kg }) => kg)).toEqual([76.4]);
  expect(await getSetting(to, 'theme')).toBe('dark');
  expect((await getSavedMeals(to))[0].items.map(({ food }) => food.name)).toEqual(['Rice, white, cooked', 'Chutney']);
  const [recipe] = await getFoodsByKind(to, 'recipe');
  expect((await getIngredients(to, recipe.id))[0].food.name).toBe('Rice, white, cooked');
  expect((await getFoodsByKind(to, 'custom')).map(({ name }) => name)).toEqual(['Chutney']);
  expect(await searchFoods(to, 'rice', { kinds: ['verified'] })).toHaveLength(1);
});

it('brings back a dataset food the device does not have', async () => {
  const backup = await createBackup(await source());
  const { db } = await openMigratedDb();
  await restoreBackup(db, backup);
  expect(await searchFoods(db, 'rice', { kinds: ['verified'] })).toMatchObject([{ source: 'USDA', sourceRecordId: '42' }]);
});

it('changes nothing when any record is invalid', async () => {
  const good = await createBackup(await source());
  const db = await seeded(99);
  await addWater(db, DAY, 100);
  const withRow = (table: string, change: object): Backup => ({
    ...good,
    data: { ...good.data, [table]: good.data[table].map((row, index, all) => (index === all.length - 1 ? { ...row, ...change } : row)) },
  });
  for (const bad of [
    withRow('food_log', { grams: -5 }),
    withRow('food_log', { food_id: 12345 }),
    withRow('weight_entries', { kg: null }),
    withRow('water_log', { 'ml) VALUES (1); --': 1 }),
    { ...good, data: { ...good.data, profile: [] } },
  ]) {
    await expect(restoreBackup(db, bad)).rejects.toThrow(/backup/i);
    expect((await getProfile(db))?.weightKg).toBe(99);
    expect(await getWaterTotal(db, DAY)).toBe(100);
  }
});

it('rejects damaged, foreign, newer and wrongly unlocked files', async () => {
  const backup = await createBackup(await source());
  const plain = await encodeBackup(backup, '', random);
  const locked = await encodeBackup(backup, 'right', random);
  const newer = await encodeBackup({ ...backup, schemaVersion: 99 }, '', random);
  const decode = (text: string, password = '') => decodeBackup(text, password, MIGRATIONS.length);
  await expect(decode('hello')).rejects.toThrow('not a Gymson backup');
  await expect(decode('{"format":"other"}')).rejects.toThrow('not a Gymson backup');
  await expect(decode(plain.replace('Chutney', 'Chutnex'))).rejects.toThrow('damaged');
  await expect(decode(plain.slice(0, -20))).rejects.toThrow('not a Gymson backup');
  await expect(decode(newer)).rejects.toThrow('newer version');
  await expect(decode(locked)).rejects.toMatchObject({ code: 'password-required' });
  await expect(decode(locked, 'wrong')).rejects.toMatchObject({ code: 'wrong-password' });
});

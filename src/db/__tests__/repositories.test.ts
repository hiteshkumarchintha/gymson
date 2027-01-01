import type { SQLiteDatabase } from 'expo-sqlite';

import {
  archiveFood, getFood, getFrequentFoods, getIngredients, getRecentFoods, getSavedMeal, getSavedMeals, getVariants,
  deleteSavedMeal, saveFood, saveMeal, saveRecipe, searchFoods, type FoodDraft,
} from '@/db/food-repository';
import { copyMeal, deleteLogEntry, getFoodLog, getLogEntry, logFoods, previousMealDay, updateLogEntry } from '@/db/log-repository';
import { getProfile, getTargets, saveProfile, saveTargets, type Profile } from '@/db/profile-repository';
import { getSetting, setSettings } from '@/db/settings-repository';
import { addWater, deleteWater, getWaterEntries, getWaterHistory, getWaterTotal, updateWater } from '@/db/water-repository';
import { addWeight, deleteWeight, getWeights, updateWeight } from '@/db/weight-repository';
import { getDataVersion, write } from '@/db/write';
import { sumNutrients } from '@/domain/nutrition';
import { openMigratedDb } from './test-db';

const draft = (values: Partial<FoodDraft>): FoodDraft => ({
  name: 'Test food', kind: 'custom', preparation: null, brand: null, category: null, servingGrams: null, labelPhoto: null,
  kcal: null, protein: null, carbs: null, fat: null, fiber: null, sugar: null, addedSugar: null, saturatedFat: null,
  ...values,
});
const profile: Profile = {
  sex: 'female', ageYears: 30, heightCm: 165, weightKg: 62.5, targetWeightKg: 60, activity: 'light', objective: 'loss',
};
const targets = { kcal: 1800, protein: 110, carbs: 200, fat: 54, fiber: 25, waterMl: 2500 };
const DAY = '2027-01-01';

let db: SQLiteDatabase;
beforeEach(async () => {
  ({ db } = await openMigratedDb());
});
const addFood = async (values: Partial<FoodDraft>) => (await getFood(db, await saveFood(db, draft(values))))!;

describe('profile and targets', () => {
  it('saves onboarding, then edits without losing anything', async () => {
    expect(await getProfile(db)).toBeNull();
    await saveProfile(db, profile, targets);
    expect(await getProfile(db)).toEqual(profile);
    expect((await getWeights(db)).map(({ kg }) => kg)).toEqual([62.5]);

    await saveProfile(db, { ...profile, heightCm: 166 }, null);
    expect((await getProfile(db))?.heightCm).toBe(166);
    expect(await getTargets(db, '2099-01-01')).toMatchObject(targets);
    expect(await getWeights(db)).toHaveLength(1);
  });

  it('uses the target in force on each day', async () => {
    for (const [day, kcal] of [['2026-12-01', 2000], ['2026-12-20', 2200]] as const) {
      await write(db, () => db.runAsync('INSERT INTO targets VALUES (?, ?, 1, 1, 1, 1, 1)', day, kcal));
    }
    const kcalOn = async (day: string) => (await getTargets(db, day))?.kcal;
    expect(await kcalOn('2026-12-19')).toBe(2000);
    expect(await kcalOn('2026-12-20')).toBe(2200);
    expect(await kcalOn('2026-11-01')).toBe(2000);
    await saveTargets(db, targets);
    expect(await kcalOn('2026-12-20')).toBe(2200);
    expect(await kcalOn('2099-01-01')).toBe(1800);
  });

  it('persists and clears settings', async () => {
    await setSettings(db, { theme: 'dark', usdaApiKey: 'x' });
    await setSettings(db, { usdaApiKey: null });
    expect(await getSetting(db, 'theme')).toBe('dark');
    expect(await getSetting(db, 'usdaApiKey')).toBeNull();
  });
});

describe('food log', () => {
  it('adds, edits and deletes entries, and totals follow', async () => {
    const rice = await addFood({ name: 'Rice', kcal: 130, protein: 2.7 });
    await logFoods(db, DAY, 'lunch', [{ food: rice, grams: 150 }, { food: rice, grams: 100 }]);
    let log = await getFoodLog(db, DAY);
    expect(sumNutrients(log).totals.kcal).toBeCloseTo(325);
    expect(log[0].sugar).toBeNull();

    await updateLogEntry(db, log[0], { grams: 300.5, meal: 'dinner' });
    log = await getFoodLog(db, DAY);
    expect(log[0]).toMatchObject({ grams: 300.5, meal: 'dinner' });
    expect(log[0].kcal).toBeCloseTo(390.65);
    expect(log[1]).toMatchObject({ grams: 100, kcal: 130 });

    await deleteLogEntry(db, log[1].id);
    expect(sumNutrients(await getFoodLog(db, DAY)).totals.kcal).toBeCloseTo(390.65);
  });

  it('keeps the logged snapshot when the food changes, even when the entry is edited later', async () => {
    const food = await addFood({ kcal: 130 });
    await logFoods(db, DAY, 'lunch', [{ food, grams: 150 }]);
    await saveFood(db, draft({ kcal: 999 }), food.id);
    await archiveFood(db, food.id);
    const [entry] = await getFoodLog(db, DAY);
    expect(entry.kcal).toBe(195);
    await updateLogEntry(db, entry, { grams: 200, meal: 'lunch' });
    expect((await getLogEntry(db, entry.id))?.kcal).toBeCloseTo(260);
  });

  it('copies a meal as new entries', async () => {
    const food = await addFood({ kcal: 100 });
    await logFoods(db, '2026-12-30', 'breakfast', [{ food, grams: 100 }]);
    await logFoods(db, '2026-12-30', 'lunch', [{ food, grams: 50 }]);
    expect(await previousMealDay(db, DAY, 'breakfast')).toBe('2026-12-30');
    expect(await previousMealDay(db, DAY, 'dinner')).toBeNull();
    expect(await copyMeal(db, 'breakfast', '2026-12-30', DAY)).toBe(1);
    const [copy] = await getFoodLog(db, DAY);
    await updateLogEntry(db, copy, { grams: 10, meal: 'breakfast' });
    expect((await getFoodLog(db, '2026-12-30'))[0].grams).toBe(100);
  });
});

describe('foods', () => {
  it('searches names, brands, categories and Indian names', async () => {
    await addFood({ name: 'Yogurt, plain' });
    await addFood({ name: 'Paneer', brand: 'Amul', kind: 'packaged', category: 'Dairy' });
    await addFood({ name: 'Licorice 100%' });
    const names = async (query: string) => (await searchFoods(db, query)).map(({ name }) => name);
    expect(await names('curd')).toEqual(['Yogurt, plain']);
    expect(await names('amul pan')).toEqual(['Paneer']);
    expect(await names('dairy')).toEqual(['Paneer']);
    expect(await names('rice')).toEqual([]);
    expect(await names("'; DROP TABLE foods; --")).toEqual([]);
    expect(await names('100%')).toEqual(['Licorice 100%']);
    expect(await searchFoods(db, '', { kinds: ['packaged'] })).toHaveLength(1);
  });

  it('pairs raw and cooked records without mixing them', async () => {
    const raw = await addFood({ name: 'Rice, white, raw', preparation: 'raw', kcal: 360 });
    const cooked = await addFood({ name: 'Rice, white, cooked', preparation: 'cooked', kcal: 130 });
    await addFood({ name: 'Rice, brown, cooked', preparation: 'cooked', kcal: 112 });
    expect((await getVariants(db, raw)).map(({ id }) => id)).toEqual([cooked.id]);
    expect((await searchFoods(db, 'rice', { preparation: 'raw' })).map(({ id }) => id)).toEqual([raw.id]);
  });

  it('lists recent and frequent foods', async () => {
    const a = await addFood({ name: 'A' });
    const b = await addFood({ name: 'B' });
    await logFoods(db, DAY, 'snacks', [{ food: a, grams: 1 }, { food: a, grams: 1 }]);
    await new Promise((resolve) => setTimeout(resolve, 5));
    await logFoods(db, DAY, 'snacks', [{ food: b, grams: 1 }]);
    expect((await getRecentFoods(db, 5)).map(({ name }) => name)).toEqual(['B', 'A']);
    expect((await getFrequentFoods(db, 5)).map(({ name }) => name)).toEqual(['A']);
  });

  it('saves recipes, merges repeated ingredients and follows ingredient corrections', async () => {
    const lentils = await addFood({ name: 'Lentils', kcal: 350, protein: 25 });
    const oil = await addFood({ name: 'Oil', kcal: 900 });
    const id = await saveRecipe(db, {
      name: 'Dal',
      yieldGrams: 500,
      ingredients: [{ food: lentils, grams: 100 }, { food: lentils, grams: 100 }, { food: oil, grams: 10 }],
    });
    expect(await getFood(db, id)).toMatchObject({ kind: 'recipe', kcal: 158, protein: null, yieldGrams: 500 });
    expect((await getIngredients(db, id)).map(({ grams }) => grams)).toEqual([200, 10]);

    await logFoods(db, DAY, 'dinner', [{ food: (await getFood(db, id))!, grams: 100 }]);
    await saveFood(db, draft({ name: 'Oil', kcal: 800, protein: 0 }), oil.id);
    expect(await getFood(db, id)).toMatchObject({ kcal: 156, protein: 10 });
    expect((await getFoodLog(db, DAY))[0].kcal).toBeCloseTo(158);
  });

  it('creates, edits and deletes saved meals', async () => {
    const idli = await addFood({ name: 'Idli', kcal: 128 });
    const sambar = await addFood({ name: 'Sambar', kcal: 86 });
    const id = await saveMeal(db, { name: 'Breakfast', items: [{ food: idli, grams: 180 }] });
    await saveMeal(db, { name: 'South Indian', items: [{ food: idli, grams: 120 }, { food: sambar, grams: 150 }] }, id);
    expect(await getSavedMeal(db, id)).toMatchObject({ name: 'South Indian', items: [{ grams: 120 }, { grams: 150 }] });
    await deleteSavedMeal(db, id);
    expect(await getSavedMeals(db)).toEqual([]);
  });
});

it('tracks water separately from food', async () => {
  await addWater(db, DAY, 250);
  await addWater(db, DAY, 500);
  const [first, second] = await getWaterEntries(db, DAY);
  await updateWater(db, first.id, 300);
  await deleteWater(db, second.id);
  expect(await getWaterTotal(db, DAY)).toBe(300);
  expect(await getWaterHistory(db, '2027-01-02', 7)).toEqual([{ day: DAY, total: 300 }]);
  expect(await getFoodLog(db, DAY)).toEqual([]);
});

it('allows several weigh-ins a day and keeps the profile on the latest', async () => {
  await saveProfile(db, { ...profile, weightKg: 62.5 }, targets);
  await addWeight(db, '2026-12-25', 64);
  expect((await getProfile(db))?.weightKg).toBe(62.5);
  await addWeight(db, '2099-01-01', 61);
  await addWeight(db, '2099-01-01', 61.4);
  expect((await getProfile(db))?.weightKg).toBe(61.4);
  const [latest] = await getWeights(db);
  await updateWeight(db, { ...latest, kg: 61.2 });
  expect((await getProfile(db))?.weightKg).toBe(61.2);
  await deleteWeight(db, latest.id);
  expect((await getProfile(db))?.weightKg).toBe(61);
  expect(await getTargets(db, '2099-01-01')).toMatchObject(targets);
});

it('runs writes one at a time, rolls back failures and announces only successes', async () => {
  const before = getDataVersion();
  const failing = write(db, async () => {
    await db.runAsync("INSERT INTO water_log (day, ml, logged_at) VALUES ('x', 1, 'x')");
    throw new Error('boom');
  });
  const following = addWater(db, DAY, 250);
  await expect(failing).rejects.toThrow('boom');
  await following;
  expect(await getWaterTotal(db, 'x')).toBe(0);
  expect(await getWaterTotal(db, DAY)).toBe(250);
  expect(getDataVersion()).toBe(before + 1);
});

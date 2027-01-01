import bundledFoods from '@/data/usda-foods.json';
import { getDatasets, installBundledFoods, installDataset, saveOnlineFood, toDatasetRow } from '@/db/dataset-repository';
import { getFood, getStapleFoods, getVariants, saveMeal, getSavedMeals, searchFoods, STAPLE_NAMES } from '@/db/food-repository';
import { getFoodLog, logFoods } from '@/db/log-repository';
import { getSetting } from '@/db/settings-repository';
import { updateFoundation, validateFoundation } from '@/services/dataset-updates';
import { parseBrandedFoods } from '@/services/usda-api';
import { openMigratedDb } from './test-db';

const DAY = '2027-01-01';
const nutrient = (number: string, amount: number) => ({ number, amount });
const foundation = (fdcId: number, description: string, kcal: number, publicationDate = '2027-04-29') => ({
  fdcId, description, dataType: 'Foundation', publicationDate,
  foodNutrients: [nutrient('208', kcal), nutrient('203', 5), nutrient('204', 1)],
});
const manyFoods = (count: number, kcal = 100) => Array.from({ length: count }, (_, i) => foundation(i + 1, `Food ${i + 1}`, kcal));

const respond = (body: unknown, status = 200) => ({ ok: status === 200, status, json: async () => body }) as Response;
const fetchMock = jest.fn<Promise<Response>, [string, RequestInit?]>();
beforeEach(() => {
  fetchMock.mockReset();
  global.fetch = fetchMock as unknown as typeof fetch;
});
const serve = (items: unknown[]) =>
  fetchMock.mockImplementation(async (url) => {
    const params = new URL(url).searchParams;
    const size = Number(params.get('pageSize'));
    const start = (Number(params.get('pageNumber')) - 1) * size;
    return respond(items.slice(start, start + size));
  });

describe('bundled USDA foods', () => {
  it('installs once and finds real Indian foods offline', async () => {
    const { db } = await openMigratedDb();
    const load = jest.fn(async () => bundledFoods);
    await installBundledFoods(db, load);
    await installBundledFoods(db, load);
    expect(load).toHaveBeenCalledTimes(1);
    const datasets = await getDatasets(db);
    expect(datasets).toHaveLength(3);
    expect(datasets.reduce((sum, { foods }) => sum + foods, 0)).toBe(13588);
    expect((await getStapleFoods(db)).map(({ name }) => name)).toEqual(STAPLE_NAMES);

    const top = async (query: string) => (await searchFoods(db, query))[0]?.name;
    expect(await top('idly')).toBe('Idli');
    expect(await top('chapati')).toMatch(/chap/i);
    expect(await top('curd')).toMatch(/^yogurt/i);
    expect(await top('palak')).toBe('Palak Paneer');
    expect(await top('egg')).toMatch(/^egg/i);
    expect(await top('rice')).toMatch(/^rice/i);
    expect(await searchFoods(db, 'pesarattu')).toEqual([]);

    const [raw] = await searchFoods(db, 'chicken breast meat only raw', { preparation: 'raw' });
    const [cooked] = await getVariants(db, raw);
    expect(raw.name).toMatch(/raw/);
    expect(cooked.preparation).toBe('cooked');
    expect(cooked.name).not.toBe(raw.name);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('dataset updates', () => {
  const release = (version: string, kcal: number, ids = ['1', '2']) => ({
    source: 'S', version, license: 'CC0',
    chunks: [JSON.stringify(ids.map((id) => toDatasetRow({
      id, name: `Food ${id}`, category: null,
      nutrients: { kcal, protein: null, carbs: null, fat: null, fiber: null, sugar: null, addedSugar: null, saturatedFat: null },
    })))],
  });

  it('replaces values, hides removed foods and never touches history', async () => {
    const { db } = await openMigratedDb();
    await installDataset(db, release('1', 100));
    const foods = await searchFoods(db, 'food');
    await logFoods(db, DAY, 'lunch', [{ food: foods[0], grams: 100 }]);
    await saveMeal(db, { name: 'Both', items: foods.map((food) => ({ food, grams: 50 })) });
    await installDataset(db, release('2', 200, ['1', '3']));
    expect((await searchFoods(db, 'food')).map(({ name, kcal }) => [name, kcal])).toEqual([['Food 1', 200], ['Food 3', 200]]);
    expect((await getFoodLog(db, DAY))[0].kcal).toBe(100);
    expect((await getSavedMeals(db))[0].items).toHaveLength(2);
  });

  it('keeps the old release when installing fails', async () => {
    const { db } = await openMigratedDb();
    await installDataset(db, release('1', 100));
    await expect(installDataset(db, { ...release('2', 200), chunks: [release('2', 200).chunks[0], '[["9",null]]'] })).rejects.toThrow();
    expect((await searchFoods(db, 'food')).map(({ kcal }) => kcal)).toEqual([100, 100]);
    expect(await getDatasets(db)).toMatchObject([{ version: '1' }]);
  });

  it('downloads a newer release once', async () => {
    const { db } = await openMigratedDb();
    serve(manyFoods(450));
    expect(await updateFoundation(db)).toEqual({ status: 'updated', version: '2027-04-29' });
    expect(await updateFoundation(db)).toEqual({ status: 'current', version: '2027-04-29' });
    expect((await getDatasets(db))[0].foods).toBe(450);
    expect(await getSetting(db, 'datasetLastError')).toBeNull();
    expect(fetchMock.mock.calls.every(([url]) => url.startsWith('https://'))).toBe(true);
  });

  it('records failures and keeps the installed foods', async () => {
    const { db } = await openMigratedDb();
    serve(manyFoods(5));
    await expect(updateFoundation(db)).rejects.toThrow('did not pass validation');
    fetchMock.mockRejectedValue(new TypeError('offline'));
    await expect(updateFoundation(db)).rejects.toThrow('internet connection');
    expect(await getSetting(db, 'datasetLastError')).toContain('internet connection');
    expect(await getDatasets(db)).toEqual([]);
  });

  it('rejects a download with too many bad records and drops duplicates', () => {
    expect(() => validateFoundation([...manyFoods(300), ...Array.from({ length: 200 }, () => ({ junk: true }))])).toThrow();
    expect(validateFoundation([...manyFoods(300), ...manyFoods(10)])).toHaveLength(300);
  });
});

describe('online foods', () => {
  const branded = (change: object) => ({
    fdcId: 7, description: 'PANEER', brandName: 'GOPI', foodCategory: 'Cheese', servingSize: 28, servingSizeUnit: 'g', publishedDate: '2022-12-22',
    foodNutrients: [{ nutrientNumber: '208', value: 321 }, { nutrientNumber: '203', value: 25 }],
    ...change,
  });

  it('keeps plausible foods per 100 g only', () => {
    const foods = parseBrandedFoods({
      foods: [
        branded({}),
        branded({ fdcId: 8, servingSizeUnit: 'ml' }),
        branded({ fdcId: 9, foodNutrients: [{ nutrientNumber: '208', value: 5000 }] }),
        branded({ fdcId: 10, foodNutrients: [] }),
      ],
    });
    expect(foods).toMatchObject([{ recordId: '7', name: 'Paneer', brand: 'GOPI', kcal: 321, sugar: null, servingGrams: 28 }]);
    expect(() => parseBrandedFoods({ error: 'x' })).toThrow('unexpected');
  });

  it('saves a chosen food for offline use, once', async () => {
    const { db } = await openMigratedDb();
    const [food] = parseBrandedFoods({ foods: [branded({})] });
    const id = await saveOnlineFood(db, food);
    expect(await saveOnlineFood(db, food)).toBe(id);
    expect(await getFood(db, id)).toMatchObject({ kind: 'packaged', brand: 'GOPI', sourceVersion: '2022-12-22', fat: null });
    expect(await searchFoods(db, 'gopi paneer')).toHaveLength(1);
  });
});

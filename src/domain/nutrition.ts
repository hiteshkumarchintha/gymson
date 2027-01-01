/** null means "unknown". It must never be treated as zero (SRS 4.7). */
export type Nutrients = {
  kcal: number | null;
  protein: number | null;
  carbs: number | null;
  fat: number | null;
  fiber: number | null;
  sugar: number | null;
  addedSugar: number | null;
  saturatedFat: number | null;
};

export const NUTRIENT_KEYS = [
  'kcal',
  'protein',
  'carbs',
  'fat',
  'fiber',
  'sugar',
  'addedSugar',
  'saturatedFat',
] as const satisfies readonly (keyof Nutrients)[];

function mapNutrients(fn: (key: keyof Nutrients) => number | null): Nutrients {
  return Object.fromEntries(NUTRIENT_KEYS.map((key) => [key, fn(key)])) as Nutrients;
}

/** consumed = per100g × grams / 100. Values stay unrounded; round only for display. */
export function nutrientsForGrams(per100g: Nutrients, grams: number): Nutrients {
  if (!Number.isFinite(grams) || grams <= 0) throw new RangeError('Grams must be greater than zero');
  return mapNutrients((key) => {
    const value = per100g[key];
    return value === null ? null : (value * grams) / 100;
  });
}

export type NutrientTotals = {
  totals: Nutrients;
  /** Nutrients for which at least one entry had no value, so the total is a minimum. */
  incomplete: (keyof Nutrients)[];
};

/** Sums known values. A total is null when entries exist but none has the value. */
export function sumNutrients(entries: Nutrients[]): NutrientTotals {
  const totals = mapNutrients((key) => {
    const known = entries.map((entry) => entry[key]).filter((value) => value !== null);
    if (entries.length > 0 && known.length === 0) return null;
    return known.reduce((sum, value) => sum + value, 0);
  });
  const incomplete = NUTRIENT_KEYS.filter((key) => entries.some((entry) => entry[key] === null));
  return { totals, incomplete };
}

/** Recipe values per 100 g of the finished dish. One unknown ingredient makes the value unknown. */
export function recipePer100g(
  ingredients: { per100g: Nutrients; grams: number }[],
  cookedYieldGrams: number,
): Nutrients {
  if (ingredients.length === 0) throw new RangeError('A recipe needs at least one ingredient');
  if (!Number.isFinite(cookedYieldGrams) || cookedYieldGrams <= 0) {
    throw new RangeError('Recipe yield must be greater than zero');
  }
  const { totals, incomplete } = sumNutrients(
    ingredients.map(({ per100g, grams }) => nutrientsForGrams(per100g, grams)),
  );
  return mapNutrients((key) => {
    const total = totals[key];
    return total === null || incomplete.includes(key) ? null : (total / cookedYieldGrams) * 100;
  });
}

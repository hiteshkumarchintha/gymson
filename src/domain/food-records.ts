// Relative import with extension: scripts/build-usda-dataset.mjs runs this file directly in Node.
import { NUTRIENT_KEYS, type Nutrients } from './nutrition.ts';

/** FoodData Central nutrient numbers, in order of preference. */
const FDC_NUMBERS: Record<keyof Nutrients, string[]> = {
  kcal: ['208', '958', '957'],
  protein: ['203'],
  carbs: ['205', '205.2'],
  fat: ['204', '298'],
  fiber: ['291', '293'],
  sugar: ['269', '269.3'],
  addedSugar: ['539'],
  saturatedFat: ['606'],
};

/** Maps FoodData Central values (per 100 g) to ours. Anything absent stays null. */
export function normalizeFdcNutrients(
  items: { number?: string | number | null; amount?: number | null }[],
): Nutrients {
  const byNumber = new Map<string, number>();
  for (const { number, amount } of items) {
    if (number != null && typeof amount === 'number' && Number.isFinite(amount)) {
      byNumber.set(String(number), amount);
    }
  }
  return Object.fromEntries(
    NUTRIENT_KEYS.map((key) => {
      const match = FDC_NUMBERS[key].find((number) => byNumber.has(number));
      return [key, match === undefined ? null : byNumber.get(match)!];
    }),
  ) as Nutrients;
}

/** Rounding in labels and lab methods can push a real food slightly past 100 g. */
const MASS_TOLERANCE_G = 5;

/** Explains why per-100 g values cannot be right, or returns null when they are plausible. */
export function nutrientProblem(nutrients: Nutrients): string | null {
  for (const key of NUTRIENT_KEYS) {
    const value = nutrients[key];
    if (value === null) continue;
    if (!Number.isFinite(value) || value < 0) return 'Values cannot be negative';
    // Pure fat is about 900 kcal per 100 g, so nothing can be much higher.
    if (value > (key === 'kcal' ? 910 : 100)) return key === 'kcal' ? 'Calories are too high' : 'A nutrient exceeds 100 g';
  }
  const { protein, carbs, fat, fiber, sugar, addedSugar, saturatedFat } = nutrients;
  if ((protein ?? 0) + (carbs ?? 0) + (fat ?? 0) > 100 + MASS_TOLERANCE_G) return 'Macros add up to more than 100 g';
  const exceeds = (part: number | null, whole: number | null) =>
    part !== null && whole !== null && part > whole + MASS_TOLERANCE_G;
  if (exceeds(saturatedFat, fat)) return 'Saturated fat exceeds total fat';
  if (exceeds(sugar, carbs)) return 'Sugar exceeds carbohydrates';
  if (exceeds(addedSugar, sugar)) return 'Added sugar exceeds total sugar';
  // Label rules differ by country: some list carbohydrate without fiber.
  if (fiber !== null && fiber + (protein ?? 0) + (fat ?? 0) > 100 + MASS_TOLERANCE_G) return 'Fiber is too high';
  return null;
}

/** Validation for records from an external dataset. */
export function recordProblem(record: { name?: string; nutrients: Nutrients }): string | null {
  if (!record.name) return 'missing name';
  if (record.nutrients.kcal === null) return 'missing calories';
  return nutrientProblem(record.nutrients);
}

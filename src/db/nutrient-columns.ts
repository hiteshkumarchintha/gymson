import type { Nutrients } from '@/domain/nutrition';

/** Column order shared by every insert. Keep in step with `nutrientValues`. */
export const NUTRIENT_COLUMN_NAMES = 'kcal, protein, carbs, fat, fiber, sugar, added_sugar, saturated_fat';
export const NUTRIENT_SELECT =
  'kcal, protein, carbs, fat, fiber, sugar, added_sugar AS addedSugar, saturated_fat AS saturatedFat';

export function nutrientValues(nutrients: Nutrients): (number | null)[] {
  const { kcal, protein, carbs, fat, fiber, sugar, addedSugar, saturatedFat } = nutrients;
  return [kcal, protein, carbs, fat, fiber, sugar, addedSugar, saturatedFat];
}

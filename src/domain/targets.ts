export type Sex = 'male' | 'female';
export type ActivityLevel = 'sedentary' | 'light' | 'moderate' | 'very' | 'extreme';
export type Objective = 'loss' | 'gain' | 'maintenance' | 'recomposition';

export type BodyInputs = {
  sex: Sex;
  ageYears: number;
  heightCm: number;
  weightKg: number;
  activity: ActivityLevel;
  objective: Objective;
};

export type Targets = {
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  waterMl: number;
};

/**
 * Starting defaults. SRS 6.8 requires a documented reference for each one.
 * See docs/NUTRITION_DEFAULTS.md for the source and review status of every number.
 */
export const ACTIVITY_MULTIPLIER: Record<ActivityLevel, number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  very: 1.725,
  extreme: 1.9,
};
export const OBJECTIVE_KCAL_DELTA: Record<Objective, number> = {
  loss: -450,
  gain: 250,
  maintenance: 0,
  recomposition: -150,
};
export const PROTEIN_G_PER_KG = 1.8;
export const FAT_ENERGY_SHARE = 0.27;
export const FIBER_G_PER_1000_KCAL = 14;
/** Lower end of the intake ranges the 2013 AHA/ACC/TOS guideline prescribes for weight loss. */
export const MIN_RECOMMENDED_KCAL: Record<Sex, number> = { female: 1200, male: 1500 };
export const DEFAULT_WATER_ML = 2500;

export const KCAL_PER_GRAM = { protein: 4, carbs: 4, fat: 9 } as const;

/** Mifflin–St Jeor resting energy estimate, kcal/day. */
export function restingEnergy({ sex, ageYears, heightCm, weightKg }: BodyInputs): number {
  return 10 * weightKg + 6.25 * heightCm - 5 * ageYears + (sex === 'male' ? 5 : -161);
}

export function totalEnergy(inputs: BodyInputs): number {
  return restingEnergy(inputs) * ACTIVITY_MULTIPLIER[inputs.activity];
}

/** Order from SRS 6.7: calories, then protein, then fat, then carbs from what remains. */
export function recommendTargets(inputs: BodyInputs): Targets {
  const rawKcal = totalEnergy(inputs) + OBJECTIVE_KCAL_DELTA[inputs.objective];
  const kcal = Math.max(MIN_RECOMMENDED_KCAL[inputs.sex], Math.round(rawKcal / 10) * 10);
  const protein = Math.round(inputs.weightKg * PROTEIN_G_PER_KG);
  const fat = Math.round((kcal * FAT_ENERGY_SHARE) / KCAL_PER_GRAM.fat);
  const remaining = kcal - protein * KCAL_PER_GRAM.protein - fat * KCAL_PER_GRAM.fat;
  return {
    kcal,
    protein,
    fat,
    carbs: Math.max(0, Math.round(remaining / KCAL_PER_GRAM.carbs)),
    fiber: Math.round((kcal / 1000) * FIBER_G_PER_1000_KCAL),
    waterMl: DEFAULT_WATER_ML,
  };
}

export function macroEnergy({ protein, carbs, fat }: Pick<Targets, 'protein' | 'carbs' | 'fat'>): number {
  return protein * KCAL_PER_GRAM.protein + carbs * KCAL_PER_GRAM.carbs + fat * KCAL_PER_GRAM.fat;
}

/** Points out a target weight that contradicts the objective, or returns null. */
export function goalWarning({ objective, weightKg, targetWeightKg }: Pick<BodyInputs, 'objective' | 'weightKg'> & { targetWeightKg: number }): string | null {
  if (objective === 'loss' && targetWeightKg > weightKg) return 'Your target weight is above your current weight, but your objective is weight loss.';
  if (objective === 'gain' && targetWeightKg < weightKg) return 'Your target weight is below your current weight, but your objective is muscle gain.';
  return null;
}

/** Explains a mismatch between the macros and the calorie target, or returns null when they agree within 5%. */
export function targetsWarning(targets: Targets): string | null {
  const energy = Math.round(macroEnergy(targets));
  if (Math.abs(energy - targets.kcal) <= targets.kcal * 0.05) return null;
  return `These macros add up to ${energy} kcal, not ${Math.round(targets.kcal)} kcal.`;
}

/** Moves the calorie target and lets carbohydrates absorb the change. */
export function withCalories(targets: Targets, kcal: number): Targets {
  const carbs = Math.max(0, Math.round(targets.carbs + (kcal - targets.kcal) / KCAL_PER_GRAM.carbs));
  return { ...targets, kcal, carbs };
}

export type TargetField = { key: keyof Targets; label: string; min: number; max: number };
export const TARGET_FIELDS: TargetField[] = [
  { key: 'kcal', label: 'Calories (kcal)', min: 500, max: 10000 },
  { key: 'protein', label: 'Protein (g)', min: 0, max: 1000 },
  { key: 'carbs', label: 'Carbs (g)', min: 0, max: 2000 },
  { key: 'fat', label: 'Fat (g)', min: 0, max: 1000 },
  { key: 'fiber', label: 'Fiber (g)', min: 0, max: 200 },
  { key: 'waterMl', label: 'Water (ml)', min: 250, max: 10000 },
];

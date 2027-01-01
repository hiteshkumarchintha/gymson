import type { DayKey } from '@/domain/dates';
import { NUTRIENT_KEYS, sumNutrients, type Nutrients } from '@/domain/nutrition';
import type { Targets } from '@/domain/targets';

/** A day within 10% of the calorie target counts as on target. Product choice, not a clinical limit. */
export const CALORIE_TOLERANCE = 0.1;

export type DayInput = {
  day: DayKey;
  entries: (Nutrients & { meal: string })[];
  targets: Targets | null;
};

export type DaySummary = {
  day: DayKey;
  /**
   * upcoming: in the future. missing: past or today with nothing logged, never treated as 0 kcal.
   * partial: breakfast, lunch or dinner has nothing logged. logged: all three have food.
   */
  status: 'upcoming' | 'missing' | 'partial' | 'logged';
  /** null when nothing was logged. */
  totals: Nutrients | null;
  /** Nutrients with an unknown value in some entry, so the total is only a minimum. */
  incomplete: (keyof Nutrients)[];
  targets: Targets | null;
  /** null when it cannot be judged, which includes being under target before the day is over. */
  calories: 'on' | 'over' | 'under' | null;
  proteinHit: boolean | null;
};

export function summarizeDay({ day, entries, targets }: DayInput, today: DayKey): DaySummary {
  if (entries.length === 0) {
    return {
      day,
      status: day > today ? 'upcoming' : 'missing',
      totals: null,
      incomplete: [],
      targets,
      calories: null,
      proteinHit: null,
    };
  }
  const { totals, incomplete } = sumNutrients(entries);
  const meals = new Set(entries.map((entry) => entry.meal));
  const complete = ['breakfast', 'lunch', 'dinner'].every((meal) => meals.has(meal));

  let calories: DaySummary['calories'] = null;
  if (targets && totals.kcal !== null) {
    const margin = targets.kcal * CALORIE_TOLERANCE;
    if (totals.kcal > targets.kcal + margin) calories = 'over';
    else if (totals.kcal >= targets.kcal - margin) calories = incomplete.includes('kcal') ? null : 'on';
    else if (!incomplete.includes('kcal') && day < today) calories = 'under';
  }
  let proteinHit: boolean | null = null;
  if (targets && totals.protein !== null) {
    if (Math.round(totals.protein) >= targets.protein) proteinHit = true;
    else if (!incomplete.includes('protein') && day < today) proteinHit = false;
  }
  return { day, status: complete ? 'logged' : 'partial', totals, incomplete, targets, calories, proteinHit };
}

export type WeekSummary = {
  days: DaySummary[];
  /** Days with at least one entry. This is the denominator for averages and target counts. */
  loggedDays: number;
  /** Mean over logged days where the value is fully known. null when there is none. */
  averages: Nutrients;
  averageTargetKcal: number | null;
  calorieHits: number;
  proteinHits: number;
};

const mean = (values: number[]) =>
  values.length === 0 ? null : values.reduce((sum, value) => sum + value, 0) / values.length;

export function summarizeWeek(inputs: DayInput[], today: DayKey): WeekSummary {
  const days = inputs.map((input) => summarizeDay(input, today));
  const logged = days.filter((day) => day.totals !== null);
  const averages = Object.fromEntries(
    NUTRIENT_KEYS.map((key) => [
      key,
      mean(
        logged.flatMap((day) => {
          const value = day.totals?.[key] ?? null;
          return value === null || day.incomplete.includes(key) ? [] : [value];
        }),
      ),
    ]),
  ) as Nutrients;
  return {
    days,
    loggedDays: logged.length,
    averages,
    averageTargetKcal: mean(logged.flatMap((day) => (day.targets ? [day.targets.kcal] : []))),
    calorieHits: logged.filter((day) => day.calories === 'on').length,
    proteinHits: logged.filter((day) => day.proteinHit).length,
  };
}

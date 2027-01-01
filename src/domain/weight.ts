import { addDays, weekDays, type DayKey } from '@/domain/dates';
import type { Objective } from '@/domain/targets';

export type WeightPoint = { day: DayKey; kg: number };
export type WeekWeight = { start: DayKey; average: number | null; count: number };

/** Monday–Sunday averages for the `count` weeks ending with the week of `day`, oldest first. */
export function weeklyWeights(points: WeightPoint[], day: DayKey, count: number): WeekWeight[] {
  const thisMonday = weekDays(day)[0];
  return Array.from({ length: count }, (_, index) => {
    const start = addDays(thisMonday, (index - count + 1) * 7);
    const end = addDays(start, 6);
    const values = points.filter((point) => point.day >= start && point.day <= end);
    const total = values.reduce((sum, point) => sum + point.kg, 0);
    return { start, count: values.length, average: values.length ? total / values.length : null };
  });
}

/** A trend needs weekly averages from at least three weeks, so one odd weigh-in cannot create it. */
const MIN_TREND_WEEKS = 3;

/** Least-squares slope of the weekly averages in kg per week, or null without enough data. */
export function weightTrend(weeks: WeekWeight[]): number | null {
  const data = weeks.flatMap(({ average }, x) => (average === null ? [] : [{ x, y: average }]));
  if (data.length < MIN_TREND_WEEKS) return null;
  const meanX = data.reduce((sum, { x }) => sum + x, 0) / data.length;
  const meanY = data.reduce((sum, { y }) => sum + y, 0) / data.length;
  const covariance = data.reduce((sum, { x, y }) => sum + (x - meanX) * (y - meanY), 0);
  const variance = data.reduce((sum, { x }) => sum + (x - meanX) ** 2, 0);
  return covariance / variance;
}

/** Expected change in % of body weight per week. Sources are in docs/NUTRITION_DEFAULTS.md. */
const EXPECTED_RATE: Record<Objective, { min: number; max: number }> = {
  loss: { min: -1, max: -0.25 },
  gain: { min: 0.25, max: 0.5 },
  maintenance: { min: -0.25, max: 0.25 },
  recomposition: { min: -0.25, max: 0.25 },
};
export const SUGGESTION_STEP_KCAL = 100;
/** Leaves time for a changed target to show up in weekly averages. */
const DAYS_BETWEEN_SUGGESTIONS = 21;

export type CalorieCheckIn =
  | { kind: 'not-enough-data' }
  | { kind: 'recent-change' }
  | { kind: 'on-track' | 'goal-reached' | 'at-minimum'; kgPerWeek: number }
  | { kind: 'suggest'; kgPerWeek: number; kcal: number };

/** Proposes a small calorie change when the sustained trend misses the objective. Never applied automatically. */
export function calorieCheckIn(input: {
  weeks: WeekWeight[];
  objective: Objective;
  targetWeightKg: number;
  kcal: number;
  minKcal: number;
  daysSinceTargetChange: number;
}): CalorieCheckIn {
  const kgPerWeek = weightTrend(input.weeks);
  const latest = input.weeks.findLast((week) => week.average !== null)?.average;
  // A trend that ended weeks ago says nothing about the current target.
  const isCurrent = input.weeks.slice(-2).some((week) => week.average !== null);
  if (kgPerWeek === null || latest == null || !isCurrent) return { kind: 'not-enough-data' };
  if (input.daysSinceTargetChange < DAYS_BETWEEN_SUGGESTIONS) return { kind: 'recent-change' };

  const { objective, targetWeightKg } = input;
  if ((objective === 'loss' && latest <= targetWeightKg) || (objective === 'gain' && latest >= targetWeightKg)) {
    return { kind: 'goal-reached', kgPerWeek };
  }
  const rate = (kgPerWeek / latest) * 100;
  const { min, max } = EXPECTED_RATE[objective];
  if (rate >= min && rate <= max) return { kind: 'on-track', kgPerWeek };
  const kcal = Math.round(input.kcal + (rate > max ? -SUGGESTION_STEP_KCAL : SUGGESTION_STEP_KCAL));
  return rate > max && kcal < input.minKcal
    ? { kind: 'at-minimum', kgPerWeek }
    : { kind: 'suggest', kgPerWeek, kcal };
}

/** Share of the way from the first recorded weight to the target, from 0 to 1. */
export function goalProgress(startKg: number, currentKg: number, targetKg: number): number {
  if (startKg === targetKg) return currentKg === targetKg ? 1 : 0;
  return Math.min(1, Math.max(0, (startKg - currentKg) / (startKg - targetKg)));
}

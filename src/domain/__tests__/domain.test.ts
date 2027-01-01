import { addDays, weekDays } from '@/domain/dates';
import { nutrientsForGrams, recipePer100g, sumNutrients, type Nutrients } from '@/domain/nutrition';
import { recommendTargets, restingEnergy, type BodyInputs } from '@/domain/targets';
import { formatNumber, parseDecimal } from '@/lib/format';

const food = (values: Partial<Nutrients>): Nutrients => ({
  kcal: null,
  protein: null,
  carbs: null,
  fat: null,
  fiber: null,
  sugar: null,
  addedSugar: null,
  saturatedFat: null,
  ...values,
});

describe('nutrition', () => {
  it('matches the SRS example: 130 kcal per 100 g at 150 g is 195 kcal', () => {
    expect(nutrientsForGrams(food({ kcal: 130 }), 150).kcal).toBe(195);
  });

  it('handles fractional grams and keeps unknown values unknown', () => {
    const result = nutrientsForGrams(food({ kcal: 130, protein: 0 }), 300.5);
    expect(result.kcal).toBeCloseTo(390.65);
    expect(result.protein).toBe(0);
    expect(result.sugar).toBeNull();
  });

  it('rejects invalid quantities', () => {
    expect(() => nutrientsForGrams(food({}), 0)).toThrow(RangeError);
    expect(() => nutrientsForGrams(food({}), NaN)).toThrow(RangeError);
  });

  it('sums known values and reports incomplete ones', () => {
    const { totals, incomplete } = sumNutrients([food({ kcal: 100, fat: 2 }), food({ kcal: 50 })]);
    expect(totals.kcal).toBe(150);
    expect(totals.fat).toBe(2);
    expect(totals.sugar).toBeNull();
    expect(incomplete).toContain('fat');
    expect(incomplete).not.toContain('kcal');
  });

  it('uses cooked yield for recipes and never hides an unknown ingredient', () => {
    const result = recipePer100g(
      [
        { per100g: food({ kcal: 360, fat: 1 }), grams: 100 },
        { per100g: food({ kcal: 900 }), grams: 10 },
      ],
      300,
    );
    expect(result.kcal).toBeCloseTo(150);
    expect(result.fat).toBeNull();
  });
});

describe('targets', () => {
  const person: BodyInputs = {
    sex: 'male',
    ageYears: 28,
    heightCm: 175,
    weightKg: 76.4,
    activity: 'moderate',
    objective: 'loss',
  };

  it('applies Mifflin–St Jeor', () => {
    expect(restingEnergy(person)).toBeCloseTo(1722.75);
    expect(restingEnergy({ ...person, sex: 'female' })).toBeCloseTo(1556.75);
  });

  it('gives macros that add up to the calorie target', () => {
    const target = recommendTargets(person);
    expect(target.kcal).toBe(2220);
    const energy = target.protein * 4 + target.carbs * 4 + target.fat * 9;
    expect(Math.abs(energy - target.kcal)).toBeLessThanOrEqual(2);
  });
});

describe('dates and formatting', () => {
  it('uses Monday–Sunday weeks across a year boundary', () => {
    const week = weekDays('2027-01-03');
    expect(week[0]).toBe('2026-12-28');
    expect(week[6]).toBe('2027-01-03');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
  });

  it('shows unknown as a dash and parses only real numbers', () => {
    expect(formatNumber(null)).toBe('—');
    expect(formatNumber(1420)).toBe('1,420');
    expect(formatNumber(1234.56, 1)).toBe('1,234.6');
    expect(parseDecimal('72,5')).toBe(72.5);
    expect(parseDecimal('')).toBeNull();
    expect(parseDecimal('7a')).toBeNull();
  });
});

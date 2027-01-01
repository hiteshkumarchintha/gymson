import { addDays, addMonths, daysBetween, monthGrid, weekDays } from '@/domain/dates';
import { preparationFromName, searchTerms, variantKey } from '@/domain/food-names';
import { nutrientProblem } from '@/domain/food-records';
import type { Nutrients } from '@/domain/nutrition';
import { DEFAULT_REMINDERS, planReminders, readReminderSettings, reminderErrors, type ReminderSettings } from '@/domain/reminders';
import { goalWarning, recommendTargets, targetsWarning, totalEnergy, withCalories, type BodyInputs } from '@/domain/targets';
import { summarizeWeek, type DayInput } from '@/domain/weekly';
import { calorieCheckIn, goalProgress, weeklyWeights, weightTrend, type WeekWeight } from '@/domain/weight';

const food = (values: Partial<Nutrients>): Nutrients => ({
  kcal: null, protein: null, carbs: null, fat: null, fiber: null, sugar: null, addedSugar: null, saturatedFat: null, ...values,
});
const TODAY = '2027-01-01';
const targets = { kcal: 2000, protein: 140, carbs: 200, fat: 60, fiber: 28, waterMl: 2500 };

describe('weekly summary', () => {
  const days = weekDays(TODAY);
  const day = (index: number, kcal: number | null, meals = ['breakfast', 'lunch', 'dinner'], protein = 50): DayInput => ({
    day: days[index],
    targets,
    entries: meals.map((meal) => ({ ...food({ kcal: kcal === null ? null : kcal / meals.length, protein }), meal })),
  });
  const empty = (index: number): DayInput => ({ day: days[index], targets, entries: [] });

  it('separates missing, partial, logged and upcoming days', () => {
    const week = summarizeWeek([day(0, 2000), day(1, 2600), empty(2), day(3, 900, ['lunch']), empty(4), empty(5), empty(6)], TODAY);
    expect(week.days.map(({ status }) => status)).toEqual(['logged', 'logged', 'missing', 'partial', 'missing', 'upcoming', 'upcoming']);
    expect(week.days.map(({ calories }) => calories)).toEqual(['on', 'over', null, 'under', null, null, null]);
    expect(week.days[2].totals).toBeNull();
    expect(week.loggedDays).toBe(3);
    expect(week.averages.kcal).toBeCloseTo((2000 + 2600 + 900) / 3);
    expect(week.averages.fiber).toBeNull();
    expect(week).toMatchObject({ calorieHits: 1, proteinHits: 2, averageTargetKcal: 2000 });
  });

  it('does not judge or average a day whose calories are partly unknown', () => {
    const partly = day(1, 300);
    partly.entries[0].kcal = null;
    const week = summarizeWeek([day(0, 2000), partly], TODAY);
    expect(week.days[1].calories).toBeNull();
    expect(week.averages.kcal).toBe(2000);
  });

  it('does not call today under target while it is still going', () => {
    const [today] = summarizeWeek([day(4, 500)], TODAY).days;
    expect(today).toMatchObject({ calories: null, proteinHit: true });
    expect(summarizeWeek([day(4, 2600)], TODAY).days[0].calories).toBe('over');
    expect(summarizeWeek([day(3, 500)], TODAY).days[0].calories).toBe('under');
  });

  it('has no averages for an empty week', () => {
    expect(summarizeWeek(days.map((_, index) => empty(index)), TODAY).averages.kcal).toBeNull();
  });
});

describe('weight', () => {
  const weeks = (...averages: (number | null)[]): WeekWeight[] =>
    averages.map((average, index) => ({ start: addDays('2026-11-23', index * 7), average, count: average === null ? 0 : 1 }));
  const check = (w: WeekWeight[], change = {}) =>
    calorieCheckIn({ weeks: w, objective: 'loss', targetWeightKg: 72, kcal: 2200, minKcal: 1500, daysSinceTargetChange: 60, ...change });

  it('averages several weigh-ins per Monday–Sunday week', () => {
    const result = weeklyWeights([{ day: '2026-12-28', kg: 76 }, { day: '2027-01-03', kg: 75 }, { day: '2026-12-27', kg: 80 }], TODAY, 3);
    expect(result.map(({ average }) => average)).toEqual([null, 80, 75.5]);
  });

  it('needs three weeks for a trend and ignores gaps', () => {
    expect(weightTrend(weeks(76, 75))).toBeNull();
    expect(weightTrend(weeks(77, null, 76, 75.5))).toBeCloseTo(-0.5);
  });

  it('suggests only small changes against a sustained trend', () => {
    expect(check(weeks(77, 76.5, 76))).toMatchObject({ kind: 'on-track' });
    expect(check(weeks(76, 76, 76))).toMatchObject({ kind: 'suggest', kcal: 2100 });
    expect(check(weeks(80, 78, 76))).toMatchObject({ kind: 'suggest', kcal: 2300 });
    expect(check(weeks(76, 76, 76), { objective: 'gain', targetWeightKg: 80 })).toMatchObject({ kind: 'suggest', kcal: 2300 });
    expect(check(weeks(76, 76, 76), { objective: 'maintenance' })).toMatchObject({ kind: 'on-track' });
  });

  it('stays quiet without enough data, after a recent change, at the goal and at the minimum', () => {
    expect(check(weeks(76, 90)).kind).toBe('not-enough-data');
    expect(check(weeks(77, 76, 75, null, null, null)).kind).toBe('not-enough-data');
    expect(check(weeks(76, 76, 76), { daysSinceTargetChange: 5 }).kind).toBe('recent-change');
    expect(check(weeks(72, 72, 72)).kind).toBe('goal-reached');
    expect(check(weeks(76, 76, 76), { kcal: 1550 }).kind).toBe('at-minimum');
  });

  it('measures progress in both directions', () => {
    expect(goalProgress(80, 76, 72)).toBe(0.5);
    expect(goalProgress(60, 63, 66)).toBe(0.5);
    expect(goalProgress(80, 82, 72)).toBe(0);
    expect(goalProgress(70, 70, 70)).toBe(1);
  });
});

describe('targets', () => {
  const person: BodyInputs = { sex: 'male', ageYears: 28, heightCm: 175, weightKg: 76.4, activity: 'sedentary', objective: 'loss' };
  it('scales resting energy by activity', () => expect(totalEnergy(person)).toBeCloseTo(1722.75 * 1.2));
  it('never recommends less than the minimum for each sex', () => {
    const small = { ...person, weightKg: 40, heightCm: 150, ageYears: 70 };
    expect(recommendTargets(small).kcal).toBe(1500);
    expect(recommendTargets({ ...small, sex: 'female' }).kcal).toBe(1200);
  });
  it('notices a target weight that contradicts the objective', () => {
    expect(goalWarning({ objective: 'gain', weightKg: 76, targetWeightKg: 72 })).toContain('muscle gain');
    expect(goalWarning({ objective: 'loss', weightKg: 76, targetWeightKg: 72 })).toBeNull();
  });
  it('checks that macros match calories', () => {
    expect(targetsWarning({ ...targets, kcal: 1900 })).toBeNull();
    expect(targetsWarning({ ...targets, kcal: 2500 })).toContain('1900 kcal');
    expect(withCalories(targets, 2100)).toEqual({ ...targets, kcal: 2100, carbs: 225 });
  });
});

describe('food names and records', () => {
  it('reads the preparation only when the name states it', () => {
    expect(preparationFromName('Rice, white, cooked', null)).toBe('cooked');
    expect(preparationFromName('Rice, white, uncooked', null)).toBe('raw');
    expect(preparationFromName('Lentils, dry', 'Legumes and Legume Products')).toBe('raw');
    expect(preparationFromName('Milk, dry, whole', 'Dairy and Egg Products')).toBeNull();
    expect(preparationFromName('Idli', null)).toBeNull();
  });
  it('groups only names that otherwise match', () => {
    expect(variantKey('Beans, black, mature seeds, raw')).toBe(variantKey('Beans, black, mature seeds, cooked, boiled, without salt'));
    expect(variantKey('Rice, white, raw')).not.toBe(variantKey('Rice, brown, cooked'));
  });
  it('expands Indian names', () => expect(searchTerms('moong dal')[0]).toEqual([['moong'], ['mung', 'bean']]));
  it('rejects impossible values but accepts unknown ones', () => {
    expect(nutrientProblem(food({}))).toBeNull();
    expect(nutrientProblem(food({ kcal: 876, fat: 99 }))).toBeNull();
    expect(nutrientProblem(food({ kcal: -1 }))).toContain('negative');
    expect(nutrientProblem(food({ protein: 50, carbs: 50, fat: 20 }))).toContain('100 g');
    expect(nutrientProblem(food({ fat: 5, saturatedFat: 20 }))).toContain('Saturated');
  });
});

describe('reminders', () => {
  const on = (key: keyof ReminderSettings): ReminderSettings => ({ ...DEFAULT_REMINDERS, [key]: { ...DEFAULT_REMINDERS[key], enabled: true } });
  const at = (hour: number, loggedMeals: string[] = []) => ({ now: new Date(2027, 0, 1, hour), loggedMeals, summary: '1,420 kcal' });
  const oneOffs = (plan: ReturnType<typeof planReminders>) => plan.flatMap((item) => (item.repeat === 'none' ? [item] : []));

  it('plans nothing by default', () => expect(planReminders(DEFAULT_REMINDERS, at(8))).toEqual([]));
  it('skips today’s missed-meal reminder once everything is logged', () => {
    expect(oneOffs(planReminders(on('missed'), at(12, ['breakfast'])))[0].body).toContain('lunch, dinner');
    const done = oneOffs(planReminders(on('missed'), at(12, ['breakfast', 'lunch', 'dinner'])));
    expect(done).toHaveLength(13);
    expect(done[0].date).toEqual(new Date(2027, 0, 2, 21, 30));
  });
  it('never plans in the past, and spaces water reminders', () => {
    expect(oneOffs(planReminders(on('summary'), at(23)))[0].date.getDate()).toBe(2);
    expect(planReminders(on('hydration'), at(8)).map((item) => item.repeat === 'daily' && item.hour)).toEqual([9, 12, 15, 18, 21]);
  });
  it('fits the iOS limit with everything on and hourly water', () => {
    const all = Object.fromEntries(Object.entries(DEFAULT_REMINDERS).map(([key, value]) => [key, { ...value, enabled: true }])) as ReminderSettings;
    all.hydration = { enabled: true, from: '00:00', to: '23:59', everyHours: 1 };
    expect(planReminders(all, at(0)).length).toBeLessThanOrEqual(64);
  });
  it('rejects bad times and a water window that ends before it starts', () => {
    expect(reminderErrors(DEFAULT_REMINDERS)).toBeNull();
    expect(reminderErrors({ ...DEFAULT_REMINDERS, missed: { enabled: true, time: '25:00' } })).toContain('HH:MM');
    expect(reminderErrors({ ...DEFAULT_REMINDERS, hydration: { ...DEFAULT_REMINDERS.hydration, to: '08:00' } })).toContain('end after');
  });
  it('ignores malformed saved settings', () => {
    expect(readReminderSettings('not json')).toEqual(DEFAULT_REMINDERS);
    expect(readReminderSettings('{"missed":{"enabled":true,"time":"99:99"}}').missed).toEqual({ enabled: true, time: '21:30' });
  });
});

it('handles months and daylight-saving changes', () => {
  expect(monthGrid(TODAY).slice(0, 5)).toEqual([null, null, null, null, TODAY]);
  expect(monthGrid('2028-02-10').filter(Boolean)).toHaveLength(29);
  expect(addMonths('2027-01-31', 1)).toBe('2027-02-01');
  expect(daysBetween('2026-03-01', '2026-04-01')).toBe(31);
});

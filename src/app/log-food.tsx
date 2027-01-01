import { router, useLocalSearchParams } from 'expo-router';
import type { SQLiteDatabase } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { View } from 'react-native';

import { BackButton, goBack } from '@/components/back-button';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Choices } from '@/components/choices';
import { Notice } from '@/components/notice';
import { Screen } from '@/components/screen';
import { Text } from '@/components/text';
import { getFood, getRecentFoods, getSavedMeals, getStapleFoods, getVariants, type Food } from '@/db/food-repository';
import { isMeal, logFoods, MEALS, type Meal } from '@/db/log-repository';
import { getTargets } from '@/db/profile-repository';
import { useDbQuery } from '@/db/use-db-query';
import { formatDay, toDayKey } from '@/domain/dates';
import { nutrientsForGrams, sumNutrients } from '@/domain/nutrition';
import { FoodBadges } from '@/features/food/food-badges';
import { FoodSearch } from '@/features/food/food-search';
import { NutritionPreview, parseGrams, PortionPicker } from '@/features/food/portion';
import { useAction } from '@/hooks/use-action';
import { capitalize, formatNumber } from '@/lib/format';
import { spacing } from '@/theme/tokens';

const MEAL_OPTIONS = MEALS.map((value) => ({ value, label: capitalize(value) }));
const QUICK_FOODS = 8;

export default function LogFoodScreen() {
  const params = useLocalSearchParams<{ meal?: string; day?: string; foodId?: string }>();
  const day = params.day ?? toDayKey(new Date());
  const [meal, setMeal] = useState<Meal>(isMeal(params.meal) ? params.meal : 'snacks');
  const [foodId, setFoodId] = useState<number | null>(params.foodId ? Number(params.foodId) : null);
  const [grams, setGrams] = useState('');
  const { run, busy, error } = useAction('The food could not be saved. Please try again.');

  const load = useCallback(
    async (database: SQLiteDatabase) => {
      const [recent, staples, meals, targets, food] = await Promise.all([
        getRecentFoods(database, QUICK_FOODS),
        getStapleFoods(database),
        getSavedMeals(database),
        getTargets(database, day),
        foodId === null ? null : getFood(database, foodId),
      ]);
      const quick = [...recent, ...staples.filter((staple) => !recent.some(({ id }) => id === staple.id))].slice(0, QUICK_FOODS);
      return { quick, meals, targets, food, variant: food ? (await getVariants(database, food))[0] : undefined };
    },
    [day, foodId],
  );
  const { db, data, error: loadError, retry } = useDbQuery(load);

  const select = (next: Food) => {
    setFoodId(next.id);
    setGrams('');
  };
  const food = data?.food?.id === foodId ? data?.food : null;
  const amount = parseGrams(grams);

  const save = () =>
    run(async () => {
      if (!food || amount === null) return;
      await logFoods(db, day, meal, [{ food, grams: amount }]);
      goBack();
    });
  const logSavedMeal = (items: { food: Food; grams: number }[]) =>
    run(async () => {
      await logFoods(db, day, meal, items);
      goBack();
    });

  return (
    <Screen
      eyebrow={formatDay(day)}
      title={`Add to ${meal}`}
      left={<BackButton />}
      footer={
        food && (
          <View style={{ gap: spacing.sm }}>
            {error && <Notice tone="error" message={error} />}
            <Button
              label={amount === null ? 'Enter an amount to save' : `Save ${grams} g to ${meal}`}
              icon="check"
              disabled={amount === null || busy}
              onPress={save}
            />
          </View>
        )
      }>
      <FoodSearch onSelect={select}>
        {loadError && <Notice tone="error" message="Foods could not be loaded." action={{ label: 'Try again', onPress: retry }} />}
        {data && data.quick.length > 0 && (
          <View style={{ gap: spacing.sm }}>
            <Text variant="label" color="textMuted">
              Recent & staples
            </Text>
            <Choices
              label="Recent and staple foods"
              options={data.quick.map(({ id, name }) => ({ value: String(id), label: name }))}
              value={foodId === null ? null : String(foodId)}
              onChange={(id) => {
                const next = data.quick.find((item) => String(item.id) === id);
                if (next) select(next);
              }}
            />
          </View>
        )}

        {food && (
          <>
            <Card>
              <View style={{ gap: spacing.xs }}>
                <Text variant="headline">{food.name}</Text>
                {food.brand && <Text color="textMuted">{food.brand}</Text>}
                <FoodBadges food={food} />
                <Text variant="monoSm" color="textMuted">
                  {food.kcal === null ? 'Calories unknown' : `${formatNumber(food.kcal)} kcal / 100 g`}
                </Text>
              </View>
              {data?.variant && food.preparation && (
                <View style={{ gap: spacing.xs }}>
                  <Choices
                    label="Preparation"
                    selectedColor="yellow"
                    columns={2}
                    options={[
                      { value: 'cooked', label: 'Cooked', icon: 'soup-kitchen' },
                      { value: 'raw', label: 'Raw / dry', icon: 'grain' },
                    ]}
                    value={food.preparation}
                    onChange={(next) => {
                      if (next !== food.preparation && data.variant) setFoodId(data.variant.id);
                    }}
                  />
                  <Text variant="label" color="textMuted">
                    Weigh the food in the state you choose.
                  </Text>
                </View>
              )}
              <PortionPicker value={grams} onChange={setGrams} servingGrams={food.servingGrams} />
              <View style={{ gap: spacing.sm }}>
                <Text variant="label" color="textMuted">
                  Meal
                </Text>
                <Choices label="Meal" options={MEAL_OPTIONS} value={meal} onChange={setMeal} columns={4} />
              </View>
            </Card>
            {amount !== null && <NutritionPreview nutrients={nutrientsForGrams(food, amount)} targets={data?.targets ?? null} />}
          </>
        )}

        {!food && (
          <>
            {error && <Notice tone="error" message={error} />}
            {data && data.meals.length > 0 && <Text variant="headline">Saved meals</Text>}
            {data?.meals.map(({ id, name, items }) => (
              <Card key={id} shadow={2} style={{ flexDirection: 'row', alignItems: 'center', padding: spacing.md }}>
                <View style={{ flex: 1 }}>
                  <Text variant="title">{name}</Text>
                  <Text variant="monoSm" color="textMuted">
                    {items.length} {items.length === 1 ? 'food' : 'foods'} ·{' '}
                    {formatNumber(sumNutrients(items.map((item) => nutrientsForGrams(item.food, item.grams))).totals.kcal)} kcal
                  </Text>
                </View>
                <Button label="Add" accessibilityLabel={`Add ${name}`} disabled={busy || items.length === 0} onPress={() => logSavedMeal(items)} />
              </Card>
            ))}
            <Button label="Create a custom food" icon="add" background="card" color="text" onPress={() => router.push('/food-form')} />
          </>
        )}
      </FoodSearch>
    </Screen>
  );
}

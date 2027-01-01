import { router } from 'expo-router';
import { useSQLiteContext, type SQLiteDatabase } from 'expo-sqlite';
import { useState } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Choices } from '@/components/choices';
import { Notice } from '@/components/notice';
import { Screen } from '@/components/screen';
import { Text } from '@/components/text';
import { getFoodsByKind, getFrequentFoods, getRecentFoods, getSavedMeals, getStapleFoods, type Food, type SavedMeal } from '@/db/food-repository';
import { logFoods, MEALS, type Meal } from '@/db/log-repository';
import { useDbQuery } from '@/db/use-db-query';
import { nutrientsForGrams, sumNutrients } from '@/domain/nutrition';
import { FoodRow } from '@/features/food/food-row';
import { FoodSearch } from '@/features/food/food-search';
import { useAction } from '@/hooks/use-action';
import { useToday } from '@/hooks/use-today';
import { capitalize, formatNumber } from '@/lib/format';
import { spacing } from '@/theme/tokens';

const FILTERS = [
  { value: 'all', label: 'All' },
  { value: 'staples', label: 'Staples' },
  { value: 'meals', label: 'Saved meals' },
  { value: 'recent', label: 'Recent' },
  { value: 'frequent', label: 'Frequent' },
  { value: 'custom', label: 'Custom' },
  { value: 'packaged', label: 'Packaged' },
  { value: 'recipe', label: 'Recipes' },
] as const;
type Filter = (typeof FILTERS)[number]['value'];

const EMPTY: Partial<Record<Filter, string>> = {
  staples: 'Setting up the food database. This happens once and takes a moment.',
  meals: 'No saved meals yet. Save a meal from the Daily tab, or create one here.',
  recent: 'Foods you log or open appear here.',
  frequent: 'Foods you log more than once appear here.',
  custom: 'No custom foods yet.',
  packaged: 'No packaged foods yet. Add one from its label, or search online above.',
  recipe: 'No recipes yet.',
};

async function loadLibrary(db: SQLiteDatabase) {
  const [staples, meals, recent, frequent, custom, packaged, recipe] = await Promise.all([
    getStapleFoods(db),
    getSavedMeals(db),
    getRecentFoods(db, 30),
    getFrequentFoods(db, 30),
    getFoodsByKind(db, 'custom'),
    getFoodsByKind(db, 'packaged'),
    getFoodsByKind(db, 'recipe'),
  ]);
  return { staples, meals, recent, frequent, custom, packaged, recipe };
}

const openFood = ({ id }: Food) => router.push({ pathname: '/food/[id]', params: { id } });

export default function LibraryScreen() {
  const [filter, setFilter] = useState<Filter>('all');
  const { data, error, retry } = useDbQuery(loadLibrary);

  const sections: { key: Exclude<Filter, 'all'>; title: string }[] =
    filter === 'all'
      ? [
          { key: 'meals', title: 'Saved meals' },
          { key: 'recipe', title: 'Recipes' },
          { key: 'custom', title: 'Custom foods' },
          { key: 'packaged', title: 'Packaged foods' },
          { key: 'staples', title: 'Indian & staple foods' },
        ]
      : [{ key: filter, title: FILTERS.find(({ value }) => value === filter)!.label }];

  return (
    <Screen
      eyebrow="Offline Food Database"
      title="Food Library"
      right={<Button label="New custom" icon="add" small onPress={() => router.push('/food-form')} />}>
      <FoodSearch onSelect={openFood} placeholder="Search idli, dosa, millets, paneer…">
        <Choices label="Show" options={FILTERS} value={filter} onChange={setFilter} />
        <View style={{ flexDirection: 'row', gap: spacing.sm }}>
          <Button label="New recipe" small background="lavender" color="onAccent" style={{ flex: 1 }} onPress={() => router.push('/recipe-form')} />
          <Button label="New packaged" small background="blue" color="onAccent" style={{ flex: 1 }} onPress={() => router.push({ pathname: '/food-form', params: { kind: 'packaged' } })} />
          <Button label="New meal" small background="yellow" color="onAccent" style={{ flex: 1 }} onPress={() => router.push('/meal-form')} />
        </View>
        {error && <Notice tone="error" message="Your library could not be loaded." action={{ label: 'Try again', onPress: retry }} />}
        {data &&
          sections.map(({ key, title }) => {
            const count = data[key].length;
            // "All" skips empty groups; a chosen filter explains why it is empty.
            if (count === 0 && filter === 'all' && key !== 'staples') return null;
            return (
              <View key={key} style={{ gap: spacing.sm }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Text variant="headline" accessibilityRole="header">
                    {title}
                  </Text>
                  {key !== 'meals' && count > 0 && (
                    <Text variant="monoSm" color="textMuted">
                      per 100 g
                    </Text>
                  )}
                </View>
                {count === 0 && <Notice message={EMPTY[key] ?? ''} />}
                {key === 'meals'
                  ? data.meals.map((meal) => <SavedMealCard key={meal.id} meal={meal} />)
                  : data[key].map((food) => <FoodRow key={food.id} food={food} onPress={() => openFood(food)} />)}
              </View>
            );
          })}
      </FoodSearch>
    </Screen>
  );
}

function SavedMealCard({ meal }: { meal: SavedMeal }) {
  const db = useSQLiteContext();
  const today = useToday();
  const [choosing, setChoosing] = useState(false);
  const [logged, setLogged] = useState<Meal | null>(null);
  const { run, busy, error } = useAction('The meal could not be logged. Please try again.');
  const { totals } = sumNutrients(meal.items.map(({ food, grams }) => nutrientsForGrams(food, grams)));
  return (
    <Card shadow={2} style={{ padding: spacing.md }}>
      <Text variant="title">{meal.name}</Text>
      <Text variant="monoSm" color="textMuted">
        {meal.items.map(({ food, grams }) => `${food.name} ${formatNumber(grams)}g`).join(' + ')} · {formatNumber(totals.kcal)} kcal
      </Text>
      {choosing ? (
        <Choices
          label={`Log ${meal.name} to`}
          columns={4}
          options={MEALS.map((value) => ({ value, label: capitalize(value) }))}
          value={null}
          onChange={(target) =>
            run(async () => {
              await logFoods(db, today, target, meal.items);
              setLogged(target);
              setChoosing(false);
            })
          }
        />
      ) : (
        <View style={{ flexDirection: 'row', gap: spacing.sm }}>
          <Button label="Edit" small background="card" color="text" onPress={() => router.push({ pathname: '/meal-form', params: { id: meal.id } })} />
          <Button label="Reuse today" small disabled={busy || meal.items.length === 0} style={{ flex: 1 }} onPress={() => setChoosing(true)} />
        </View>
      )}
      {logged && <Text variant="label" color="primary" accessibilityLiveRegion="polite">Added to today’s {logged}.</Text>}
      {error && <Notice tone="error" message={error} />}
    </Card>
  );
}

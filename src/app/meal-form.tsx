import { useLocalSearchParams } from 'expo-router';
import { useSQLiteContext, type SQLiteDatabase } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { View } from 'react-native';

import { BackButton, goBack } from '@/components/back-button';
import { Button } from '@/components/button';
import { Notice } from '@/components/notice';
import { Screen } from '@/components/screen';
import { Text } from '@/components/text';
import { TextField } from '@/components/text-field';
import { deleteSavedMeal, getFood, getSavedMeal, mergeItems, saveMeal, type Ingredient } from '@/db/food-repository';
import { getFoodLog } from '@/db/log-repository';
import { useDbQuery } from '@/db/use-db-query';
import { ItemsEditor, parseItems, toDraftItems } from '@/features/food/items-editor';
import { useAction } from '@/hooks/use-action';
import { confirm } from '@/lib/confirm';
import { capitalize } from '@/lib/format';
import { spacing } from '@/theme/tokens';

/** Edits a saved meal (`id`), or starts one from a logged meal (`day` and `meal`) or from nothing. */
export default function MealFormScreen() {
  const { id, day, meal } = useLocalSearchParams<{ id?: string; day?: string; meal?: string }>();
  const load = useCallback(
    async (db: SQLiteDatabase): Promise<{ name: string; items: Ingredient[] } | 'missing'> => {
      if (id) return (await getSavedMeal(db, Number(id))) ?? 'missing';
      if (!day || !meal) return { name: '', items: [] };
      const entries = (await getFoodLog(db, day)).filter((entry) => entry.meal === meal);
      const items = await Promise.all(
        entries.map(async ({ foodId, grams }) => ({ food: foodId === null ? null : await getFood(db, foodId), grams })),
      );
      return { name: `My ${meal}`, items: mergeItems(items.flatMap(({ food, grams }) => (food ? [{ food, grams }] : []))) };
    },
    [id, day, meal],
  );
  const { data, error, retry } = useDbQuery(load);
  if (data && data !== 'missing') return <MealForm id={id ? Number(id) : undefined} initial={data} />;
  return (
    <Screen title="Saved meal" left={<BackButton fallback="/library" />}>
      {error && <Notice tone="error" message="This meal could not be loaded." action={{ label: 'Try again', onPress: retry }} />}
      {data === 'missing' && <Notice message="This meal no longer exists." />}
    </Screen>
  );
}

function MealForm({ id, initial }: { id?: number; initial: { name: string; items: Ingredient[] } }) {
  const db = useSQLiteContext();
  const [name, setName] = useState(initial.name);
  const [items, setItems] = useState(() => toDraftItems(initial.items));
  const [submitted, setSubmitted] = useState(false);
  const { run, busy, error } = useAction('The meal could not be saved. Please try again.');
  const parsed = parseItems(items);

  const save = () => {
    setSubmitted(true);
    if (!name.trim() || !parsed?.length) return;
    run(async () => {
      await saveMeal(db, { name: capitalize(name.trim()), items: parsed }, id);
      goBack('/library');
    });
  };
  const remove = () =>
    run(async () => {
      if (id === undefined || !(await confirm(`Delete ${name}?`, 'Days you already logged stay the same.', 'Delete'))) return;
      await deleteSavedMeal(db, id);
      goBack('/library');
    });

  return (
    <Screen
      eyebrow="Saved meals"
      title={id === undefined ? 'New saved meal' : 'Edit saved meal'}
      left={<BackButton fallback="/library" />}
      footer={
        <View style={{ gap: spacing.sm }}>
          {error && <Notice tone="error" message={error} />}
          <View style={{ flexDirection: 'row', gap: spacing.sm }}>
            {id !== undefined && <Button label="Delete" icon="delete-outline" background="errorContainer" color="onErrorContainer" disabled={busy} onPress={remove} />}
            <Button label="Save meal" icon="check" disabled={busy} style={{ flex: 1 }} onPress={save} />
          </View>
        </View>
      }>
      <TextField label="Meal name" value={name} onChangeText={setName} error={submitted && !name.trim() ? 'Enter a name' : null} />
      <Text variant="headline">Foods</Text>
      {submitted && items.length === 0 && <Text color="error">Add at least one food.</Text>}
      <ItemsEditor items={items} onChange={setItems} showErrors={submitted} />
    </Screen>
  );
}

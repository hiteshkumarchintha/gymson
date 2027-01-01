import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext, type SQLiteDatabase } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { View } from 'react-native';

import { BackButton, goBack } from '@/components/back-button';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Notice } from '@/components/notice';
import { NumberField } from '@/components/number-field';
import { Screen } from '@/components/screen';
import { Text } from '@/components/text';
import { TextField } from '@/components/text-field';
import { getFood, getIngredients, saveRecipe, type Food, type FoodKind, type Ingredient } from '@/db/food-repository';
import { useDbQuery } from '@/db/use-db-query';
import { nutrientsForGrams, recipePer100g, sumNutrients } from '@/domain/nutrition';
import { macroLine } from '@/features/food/food-row';
import { ItemsEditor, parseItems, toDraftItems } from '@/features/food/items-editor';
import { useAction } from '@/hooks/use-action';
import { formatNumber, parseDecimal, toInput } from '@/lib/format';
import { spacing } from '@/theme/tokens';

const INGREDIENT_KINDS: FoodKind[] = ['verified', 'custom', 'packaged'];
const MAX_YIELD = 50_000;

export default function RecipeFormScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  return id ? <EditRecipe id={Number(id)} /> : <RecipeForm />;
}

function EditRecipe({ id }: { id: number }) {
  const load = useCallback(
    async (db: SQLiteDatabase) => ({ recipe: await getFood(db, id), ingredients: await getIngredients(db, id) }),
    [id],
  );
  const { data, error, retry } = useDbQuery(load);
  if (data?.recipe?.kind === 'recipe') return <RecipeForm recipe={data.recipe} ingredients={data.ingredients} />;
  return (
    <Screen title="Edit recipe" left={<BackButton fallback="/library" />}>
      {error && <Notice tone="error" message="This recipe could not be loaded." action={{ label: 'Try again', onPress: retry }} />}
      {data && <Notice message="This recipe no longer exists." />}
    </Screen>
  );
}

function RecipeForm({ recipe, ingredients = [] }: { recipe?: Food; ingredients?: Ingredient[] }) {
  const db = useSQLiteContext();
  const [name, setName] = useState(recipe?.name ?? '');
  const [items, setItems] = useState(() => toDraftItems(ingredients));
  const [yieldText, setYieldText] = useState(toInput(recipe?.yieldGrams ?? null));
  const [submitted, setSubmitted] = useState(false);
  const { run, busy, error } = useAction('The recipe could not be saved. Please try again.');

  const parsed = parseItems(items);
  const yieldGrams = parseDecimal(yieldText);
  const yieldValid = yieldGrams !== null && yieldGrams > 0 && yieldGrams <= MAX_YIELD;
  const hasItems = parsed !== null && parsed.length > 0;
  const rawWeight = parsed?.reduce((sum, { grams }) => sum + grams, 0) ?? 0;
  const total = hasItems ? sumNutrients(parsed.map(({ food, grams }) => nutrientsForGrams(food, grams))) : null;
  const per100 = hasItems && yieldValid ? recipePer100g(parsed.map(({ food, grams }) => ({ per100g: food, grams })), yieldGrams) : null;

  const save = () => {
    setSubmitted(true);
    if (!name.trim() || !hasItems || !yieldValid) return;
    run(async () => {
      const id = await saveRecipe(db, { name: name.trim(), yieldGrams, ingredients: parsed }, recipe?.id);
      if (recipe) goBack();
      else router.replace({ pathname: '/food/[id]', params: { id } });
    });
  };

  return (
    <Screen
      eyebrow="Your recipes"
      title={recipe ? 'Edit recipe' : 'New recipe'}
      left={<BackButton fallback="/library" />}
      footer={
        <View style={{ gap: spacing.sm }}>
          {error && <Notice tone="error" message={error} />}
          <Button label="Save recipe" icon="check" disabled={busy} onPress={save} />
        </View>
      }>
      <TextField label="Recipe name" value={name} onChangeText={setName} error={submitted && !name.trim() ? 'Enter a name' : null} />
      <Text variant="headline">Ingredients</Text>
      {submitted && items.length === 0 && <Text color="error">Add at least one ingredient.</Text>}
      <ItemsEditor items={items} onChange={setItems} kinds={INGREDIENT_KINDS} showErrors={submitted} />
      <Card>
        <Text variant="title">Finished weight</Text>
        <Text color="textMuted">
          Weigh the whole dish after cooking. Water lost or added changes the values per 100 g.
          {rawWeight > 0 ? ` Ingredients add up to ${formatNumber(rawWeight)} g.` : ''}
        </Text>
        <NumberField label="Cooked weight (g)" value={yieldText} onChangeText={setYieldText} error={submitted && !yieldValid ? 'Enter the finished weight' : null} />
      </Card>
      {total && (
        <Card background="inset" shadow={0}>
          <Text variant="label" color="textMuted">
            Whole recipe
          </Text>
          <Text variant="headline">
            {total.incomplete.includes('kcal') ? 'At least ' : ''}
            {formatNumber(total.totals.kcal)} kcal
          </Text>
          <Text variant="monoSm">{macroLine(total.totals)}</Text>
          {per100 && (
            <>
              <Text variant="label" color="textMuted">
                Per 100 g
              </Text>
              <Text variant="headline">{per100.kcal === null ? 'Unknown' : `${formatNumber(per100.kcal)} kcal`}</Text>
              <Text variant="monoSm">{macroLine(per100)}</Text>
            </>
          )}
          {total.incomplete.length > 0 && (
            <Text variant="label" color="textMuted">
              Some ingredients have unknown values, so those stay unknown per 100 g.
            </Text>
          )}
        </Card>
      )}
    </Screen>
  );
}

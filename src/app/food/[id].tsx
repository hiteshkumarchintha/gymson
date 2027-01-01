import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import type { SQLiteDatabase } from 'expo-sqlite';
import { useCallback } from 'react';
import { View } from 'react-native';

import { BackButton, goBack } from '@/components/back-button';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Notice } from '@/components/notice';
import { Screen } from '@/components/screen';
import { Text } from '@/components/text';
import { archiveFood, getFood, getIngredients, getLabelPhoto } from '@/db/food-repository';
import { useDbQuery } from '@/db/use-db-query';
import { FoodBadges } from '@/features/food/food-badges';
import { useAction } from '@/hooks/use-action';
import { confirm } from '@/lib/confirm';
import { formatGrams, formatNumber } from '@/lib/format';
import { radius, spacing } from '@/theme/tokens';

const ROWS = [
  { key: 'protein', label: 'Protein' },
  { key: 'carbs', label: 'Carbohydrates' },
  { key: 'fat', label: 'Fat' },
  { key: 'saturatedFat', label: 'Saturated fat' },
  { key: 'fiber', label: 'Fiber' },
  { key: 'sugar', label: 'Total sugar' },
  { key: 'addedSugar', label: 'Added sugar' },
] as const;

export default function FoodScreen() {
  const id = Number(useLocalSearchParams<{ id: string }>().id);
  const load = useCallback(
    async (database: SQLiteDatabase) => {
      const [food, photo, ingredients] = await Promise.all([getFood(database, id), getLabelPhoto(database, id), getIngredients(database, id)]);
      return { food, photo, ingredients };
    },
    [id],
  );
  const { db, data, error, retry } = useDbQuery(load);
  const action = useAction('The food could not be deleted. Please try again.');

  const food = data?.food;
  if (!food) {
    return (
      <Screen title="Food" left={<BackButton fallback="/library" />}>
        {error && <Notice tone="error" message="This food could not be loaded." action={{ label: 'Try again', onPress: retry }} />}
        {data && <Notice message="This food no longer exists." />}
      </Screen>
    );
  }
  const isOwn = food.source === null;
  const edit = () =>
    food.kind === 'recipe'
      ? router.push({ pathname: '/recipe-form', params: { id } })
      : router.push({ pathname: '/food-form', params: { id } });
  const remove = () =>
    action.run(async () => {
      if (!(await confirm(`Delete ${food.name}?`, 'It leaves your library. Days you already logged stay the same.', 'Delete'))) return;
      await archiveFood(db, id);
      goBack('/library');
    });

  return (
    <Screen
      eyebrow="Food details"
      title={food.name}
      left={<BackButton fallback="/library" />}
      footer={<Button label="Log this food" icon="add" onPress={() => router.push({ pathname: '/log-food', params: { foodId: id } })} />}>
      <Card>
        {food.brand && <Text color="textMuted">{food.brand}</Text>}
        <FoodBadges food={food} />
        <View>
          <Text variant="label" color="textMuted">
            Per 100 g
          </Text>
          <Text variant="display">{food.kcal === null ? 'Unknown' : `${formatNumber(food.kcal)} kcal`}</Text>
        </View>
        {ROWS.map(({ key, label }) => (
          <View key={key} style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text>{label}</Text>
            <Text variant="mono">{formatGrams(food[key])}</Text>
          </View>
        ))}
        {food.servingGrams && <Text variant="monoSm" color="textMuted">Serving: {formatGrams(food.servingGrams)}</Text>}
        {food.yieldGrams && <Text variant="monoSm" color="textMuted">Recipe makes {formatGrams(food.yieldGrams)}</Text>}
      </Card>

      {data.ingredients.length > 0 && (
        <Card shadow={0}>
          <Text variant="title">Ingredients</Text>
          {data.ingredients.map((item) => (
            <View key={item.food.id} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: spacing.sm }}>
              <Text style={{ flex: 1 }}>{item.food.name}</Text>
              <Text variant="mono">{formatGrams(item.grams)}</Text>
            </View>
          ))}
        </Card>
      )}

      {data.photo && (
        <Card shadow={0}>
          <Text variant="title">Label photo</Text>
          <Image source={data.photo} contentFit="contain" accessibilityLabel={`Nutrition label of ${food.name}`} style={{ width: '100%', height: 320, borderRadius: radius.base }} />
        </Card>
      )}

      <Card shadow={0} background="inset">
        <Text variant="title">Source</Text>
        {isOwn ? (
          <Text>{food.kind === 'recipe' ? 'Calculated from your recipe.' : 'Values you entered.'}</Text>
        ) : (
          <>
            <Text>{food.source}</Text>
            <Text variant="monoSm" color="textMuted">
              Record {food.sourceRecordId} · {food.sourceVersion}
            </Text>
          </>
        )}
        {food.category && <Text variant="monoSm" color="textMuted">Category: {food.category}</Text>}
      </Card>

      {action.error && <Notice tone="error" message={action.error} />}
      {isOwn && (
        <View style={{ flexDirection: 'row', gap: spacing.sm }}>
          <Button label="Delete" icon="delete-outline" background="errorContainer" color="onErrorContainer" disabled={action.busy} style={{ flex: 1 }} onPress={remove} />
          <Button label="Edit" icon="edit" background="card" color="text" style={{ flex: 1 }} onPress={edit} />
        </View>
      )}
    </Screen>
  );
}

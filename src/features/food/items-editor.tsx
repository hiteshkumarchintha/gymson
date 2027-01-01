import { View } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { NumberField } from '@/components/number-field';
import { Text } from '@/components/text';
import type { Food, FoodKind, Ingredient } from '@/db/food-repository';
import { FoodSearch } from '@/features/food/food-search';
import { parseGrams } from '@/features/food/portion';
import { toInput } from '@/lib/format';
import { spacing } from '@/theme/tokens';

export type DraftItem = { food: Food; grams: string };
export const toDraftItems = (items: Ingredient[]): DraftItem[] =>
  items.map(({ food, grams }) => ({ food, grams: toInput(grams) }));

/** null while any amount is missing or invalid. */
export function parseItems(items: DraftItem[]): Ingredient[] | null {
  const parsed = items.flatMap(({ food, grams }) => {
    const value = parseGrams(grams);
    return value === null ? [] : [{ food, grams: value }];
  });
  return parsed.length === items.length ? parsed : null;
}

type Props = { items: DraftItem[]; onChange: (items: DraftItem[]) => void; kinds?: FoodKind[]; showErrors: boolean };

/** A list of foods with gram amounts, for recipes and saved meals. */
export function ItemsEditor({ items, onChange, kinds, showErrors }: Props) {
  return (
    <>
      {items.map(({ food, grams }) => (
        <Card key={food.id} shadow={0} style={{ padding: spacing.md }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
            <Text variant="labelLg" style={{ flex: 1 }}>
              {food.name}
            </Text>
            <Button
              label={`Remove ${food.name}`}
              icon="close"
              iconOnly
              background="card"
              color="text"
              onPress={() => onChange(items.filter((item) => item.food.id !== food.id))}
            />
          </View>
          <NumberField
            label="Grams"
            value={grams}
            onChangeText={(text) => onChange(items.map((item) => (item.food.id === food.id ? { food, grams: text } : item)))}
            error={showErrors && parseGrams(grams) === null ? 'Enter the amount in grams' : null}
          />
        </Card>
      ))}
      <FoodSearch
        kinds={kinds}
        placeholder="Add a food…"
        onSelect={(food) => {
          if (!items.some((item) => item.food.id === food.id)) onChange([...items, { food, grams: '' }]);
        }}
      />
    </>
  );
}

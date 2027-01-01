import { Pressable, View } from 'react-native';

import { Card } from '@/components/card';
import { Text } from '@/components/text';
import type { Food } from '@/db/food-repository';
import { FoodBadges } from '@/features/food/food-badges';
import type { Nutrients } from '@/domain/nutrition';
import { formatNumber } from '@/lib/format';
import { spacing } from '@/theme/tokens';

const gram = (value: number | null) => (value === null ? '—' : `${formatNumber(value, 1)}g`);

/** "P 8.4g · C 26.2g · F 3.9g · Fiber —" */
export const macroLine = ({ protein, carbs, fat, fiber }: Nutrients) =>
  `P ${gram(protein)} · C ${gram(carbs)} · F ${gram(fat)} · Fiber ${gram(fiber)}`;

/** A food with its values per 100 g. */
export function FoodRow({ food, onPress }: { food: Food; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={food.name} onPress={onPress}>
      <Card shadow={0} style={{ padding: spacing.md, flexDirection: 'row', alignItems: 'center' }}>
        <View style={{ flex: 1, gap: spacing.xs }}>
          <Text variant="labelLg">{food.brand ? `${food.name} (${food.brand})` : food.name}</Text>
          <FoodBadges food={food} />
          <Text variant="monoSm" color="textMuted">
            {macroLine(food)}
          </Text>
        </View>
        <Text variant="mono">{formatNumber(food.kcal)} kcal</Text>
      </Card>
    </Pressable>
  );
}

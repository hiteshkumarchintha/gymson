import { View } from 'react-native';

import { Badge } from '@/components/badge';
import type { Food } from '@/db/food-repository';
import type { Colors } from '@/theme/tokens';

const KIND: Record<Food['kind'], { label: string; color: keyof Colors }> = {
  verified: { label: 'Verified', color: 'lime' },
  custom: { label: 'Custom', color: 'inset' },
  recipe: { label: 'Recipe', color: 'lavender' },
  packaged: { label: 'Label', color: 'blue' },
};

/** FNDDS describes foods as people eat them, so "Millet" there is the cooked dish. */
export function preparationLabel(food: Pick<Food, 'preparation' | 'source'>): string | null {
  if (food.preparation) return food.preparation === 'raw' ? 'Raw / dry' : 'Cooked';
  return food.source?.includes('FNDDS') ? 'As eaten' : null;
}

export function FoodBadges({ food }: { food: Food }) {
  const preparation = preparationLabel(food);
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4 }}>
      <Badge label={KIND[food.kind].label} background={KIND[food.kind].color} />
      {preparation && <Badge label={preparation} background={food.preparation === 'cooked' ? 'yellow' : 'inset'} />}
    </View>
  );
}

import { View } from 'react-native';

import { Card } from '@/components/card';
import { Choices } from '@/components/choices';
import { NumberField } from '@/components/number-field';
import { ProgressBar } from '@/components/progress-bar';
import { Text } from '@/components/text';
import type { Nutrients } from '@/domain/nutrition';
import type { Targets } from '@/domain/targets';
import { formatGrams, formatNumber, parseDecimal } from '@/lib/format';
import { spacing } from '@/theme/tokens';

const MAX_GRAMS = 5000;

export function parseGrams(text: string): number | null {
  const grams = parseDecimal(text);
  return grams !== null && grams > 0 && grams <= MAX_GRAMS ? grams : null;
}

type PortionProps = { value: string; onChange: (grams: string) => void; servingGrams?: number | null };

export function PortionPicker({ value, onChange, servingGrams }: PortionProps) {
  const portions = [50, 100, 150, 200].map((grams) => ({ value: String(grams), label: `${grams} g` }));
  const options = servingGrams
    ? [{ value: String(servingGrams), label: `Serving ${formatNumber(servingGrams, servingGrams % 1 ? 1 : 0)} g` }, ...portions.filter(({ value: grams }) => grams !== String(servingGrams))]
    : portions;
  return (
    <View style={{ gap: spacing.md }}>
      <Text variant="label" color="textMuted">
        Tap a portion
      </Text>
      <Choices label="Portion" options={options} value={value} onChange={onChange} columns={servingGrams ? undefined : 4} />
      <NumberField
        label="Exact grams"
        value={value}
        onChangeText={onChange}
        placeholder="0"
        error={value !== '' && parseGrams(value) === null ? `Enter more than 0 and up to ${formatNumber(MAX_GRAMS)}` : null}
      />
    </View>
  );
}

/** What an amount adds to the day. Bars show the share of each daily target. */
export function NutritionPreview({ nutrients, targets }: { nutrients: Nutrients; targets: Targets | null }) {
  const macros = [
    { key: 'protein', label: 'Protein', color: 'orange' },
    { key: 'carbs', label: 'Carbs', color: 'yellow' },
    { key: 'fat', label: 'Fat', color: 'lavender' },
  ] as const;
  const details = [
    { key: 'fiber', label: 'Fiber' },
    { key: 'sugar', label: 'Sugar' },
    { key: 'addedSugar', label: 'Added sugar' },
    { key: 'saturatedFat', label: 'Saturated fat' },
  ] as const;
  return (
    <Card background="inset">
      <View>
        <Text variant="label" color="textMuted">
          Your meal addition
        </Text>
        <Text variant="display">{nutrients.kcal === null ? 'Unknown' : `${formatNumber(nutrients.kcal)} kcal`}</Text>
      </View>
      <View style={{ flexDirection: 'row', gap: spacing.sm }}>
        {macros.map(({ key, label, color }) => (
          <View key={key} style={{ flex: 1, gap: spacing.xs }}>
            <Text variant="label" color="textMuted">
              {label}
            </Text>
            <Text variant="mono">{formatGrams(nutrients[key])}</Text>
            <ProgressBar label={`${label}, share of daily target`} value={nutrients[key]} target={targets?.[key] ?? 0} color={color} height={8} />
          </View>
        ))}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: spacing.xs }}>
        {details.map(({ key, label }) => (
          <Text key={key} variant="monoSm" color="textMuted" style={{ width: '50%' }}>
            {label}: {formatGrams(nutrients[key])}
          </Text>
        ))}
      </View>
    </Card>
  );
}

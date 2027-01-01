import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Text } from '@/components/text';
import { addMonths, formatDay, formatMonth, monthGrid, type DayKey } from '@/domain/dates';
import { useTheme } from '@/theme/theme-provider';
import { radius } from '@/theme/tokens';

type Props = { value: DayKey; onChange: (day: DayKey) => void; /** Last selectable day. */ max?: DayKey };

/** Month calendar, Monday first. */
export function DayPicker({ value, onChange, max }: Props) {
  const { colors } = useTheme();
  const [month, setMonth] = useState(value);
  return (
    <Card>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Button label="Previous month" icon="chevron-left" iconOnly background="card" color="text" onPress={() => setMonth(addMonths(month, -1))} />
        <Text variant="title">{formatMonth(month)}</Text>
        <Button label="Next month" icon="chevron-right" iconOnly background="card" color="text" onPress={() => setMonth(addMonths(month, 1))} />
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((letter, index) => (
          <Text key={index} variant="label" color="textMuted" style={{ width: `${100 / 7}%`, textAlign: 'center' }}>
            {letter}
          </Text>
        ))}
        {monthGrid(month).map((day, index) => {
          if (!day) return <View key={index} style={{ width: `${100 / 7}%` }} />;
          const selected = day === value;
          const disabled = max !== undefined && day > max;
          return (
            <Pressable
              key={day}
              accessibilityRole="button"
              aria-label={formatDay(day)}
              aria-selected={selected}
              disabled={disabled}
              onPress={() => onChange(day)}
              style={{
                width: `${100 / 7}%`,
                minHeight: 48,
                alignItems: 'center',
                justifyContent: 'center',
                borderWidth: 2,
                borderRadius: radius.base,
                borderColor: selected ? colors.outline : 'transparent',
                backgroundColor: selected ? colors.lime : 'transparent',
                opacity: disabled ? 0.35 : 1,
              }}>
              <Text variant="mono" color={selected ? 'onLime' : 'text'}>
                {Number(day.slice(8))}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </Card>
  );
}

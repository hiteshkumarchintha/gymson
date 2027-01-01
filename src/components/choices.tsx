import { View } from 'react-native';

import { Button, type IconName } from '@/components/button';
import { spacing, type Colors } from '@/theme/tokens';

type Props<T extends string> = {
  label: string;
  options: readonly { value: T; label: string; icon?: IconName }[];
  value: T | null;
  onChange: (value: T) => void;
  selectedColor?: 'lime' | 'yellow' | 'orange';
  /** Options per row. Leave out to size each option to its text. */
  columns?: 1 | 2 | 3 | 4;
};

/** Pick one option. Selection is announced, not shown by color alone to screen readers. */
export function Choices<T extends string>({ label, options, value, onChange, selectedColor = 'lime', columns }: Props<T>) {
  const selectedText: keyof Colors = selectedColor === 'lime' ? 'onLime' : 'onAccent';
  return (
    <View role="radiogroup" aria-label={label} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Button
            key={option.value}
            role="radio"
            aria-checked={selected}
            label={option.label}
            icon={option.icon}
            small={!columns || columns > 2}
            background={selected ? selectedColor : 'card'}
            color={selected ? selectedText : 'text'}
            onPress={() => onChange(option.value)}
            style={columns ? { flexGrow: 1, flexBasis: `${100 / columns - 4}%` } : { maxWidth: '100%' }}
          />
        );
      })}
    </View>
  );
}

import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Pressable, View } from 'react-native';

import { Text } from '@/components/text';
import { useTheme } from '@/theme/theme-provider';
import { MIN_TOUCH, radius, spacing } from '@/theme/tokens';

type Props = { label: string; hint?: string; value: boolean; onChange: (value: boolean) => void };

/** Checkbox row. */
export function Toggle({ label, hint, value, onChange }: Props) {
  const { colors } = useTheme();
  return (
    <Pressable
      role="checkbox"
      aria-checked={value}
      accessibilityLabel={label}
      onPress={() => onChange(!value)}
      style={{ minHeight: MIN_TOUCH, flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
      <View style={{ flex: 1 }}>
        <Text variant="labelLg">{label}</Text>
        {hint && (
          <Text variant="label" color="textMuted">
            {hint}
          </Text>
        )}
      </View>
      <View
        style={{
          width: 28,
          height: 28,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: value ? colors.lime : colors.inset,
          borderColor: colors.outline,
          borderWidth: 2,
          borderRadius: radius.sm,
        }}>
        {value && <MaterialIcons name="check" size={20} color={colors.onLime} />}
      </View>
    </Pressable>
  );
}

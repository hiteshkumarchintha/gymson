import { View } from 'react-native';

import { Text } from '@/components/text';
import { useTheme } from '@/theme/theme-provider';
import { radius, type Colors } from '@/theme/tokens';

export function Badge({ label, background = 'inset' }: { label: string; background?: keyof Colors }) {
  const { colors } = useTheme();
  const isAccent = ['lime', 'orange', 'lavender', 'blue', 'yellow'].includes(background);
  return (
    <View
      style={{
        alignSelf: 'flex-start',
        backgroundColor: colors[background],
        borderColor: colors.outline,
        borderWidth: 1.5,
        borderRadius: radius.sm,
        paddingHorizontal: 6,
        paddingVertical: 2,
      }}>
      <Text variant="label" color={isAccent ? 'onAccent' : 'text'}>
        {label}
      </Text>
    </View>
  );
}

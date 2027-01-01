import { View, type ViewProps } from 'react-native';

import { useTheme } from '@/theme/theme-provider';
import { radius, spacing, type Colors } from '@/theme/tokens';

type Props = ViewProps & { background?: keyof Colors; shadow?: 0 | 2 | 3 };

export function Card({ background = 'card', shadow = 3, style, ...rest }: Props) {
  const { colors } = useTheme();
  return (
    <View
      {...rest}
      style={[
        {
          backgroundColor: colors[background],
          borderColor: colors.outline,
          borderWidth: 2,
          borderRadius: radius.md,
          padding: spacing.lg,
          gap: spacing.md,
          boxShadow: shadow ? `${shadow}px ${shadow}px 0px 0px ${colors.shadow}` : undefined,
        },
        style,
      ]}
    />
  );
}

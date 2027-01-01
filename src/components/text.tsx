import { Text as RNText, type TextProps } from 'react-native';

import { useTheme } from '@/theme/theme-provider';
import { typography, type Colors } from '@/theme/tokens';

type Props = TextProps & { variant?: keyof typeof typography; color?: keyof Colors };

export function Text({ variant = 'body', color = 'text', style, ...rest }: Props) {
  const { colors } = useTheme();
  return (
    <RNText
      {...rest}
      style={[typography[variant], { color: colors[color], fontVariant: ['tabular-nums'] }, style]}
    />
  );
}

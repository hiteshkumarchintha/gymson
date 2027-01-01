import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import type { ComponentProps } from 'react';
import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';

import { Text } from '@/components/text';
import { useTheme } from '@/theme/theme-provider';
import { MIN_TOUCH, radius, spacing, type Colors } from '@/theme/tokens';

export type IconName = ComponentProps<typeof MaterialIcons>['name'];

type Props = Omit<PressableProps, 'style' | 'children'> & {
  label: string;
  icon?: IconName;
  /** Shows only the icon. `label` is still read by screen readers. */
  iconOnly?: boolean;
  background?: keyof Colors;
  color?: keyof Colors;
  /** Smaller text for tight rows. The touch target stays 48px. */
  small?: boolean;
  style?: StyleProp<ViewStyle>;
};

/** Hard-shadow button that presses into its shadow. */
export function Button({
  label,
  icon,
  iconOnly = false,
  background = 'lime',
  color = 'onLime',
  small = false,
  disabled,
  style,
  ...rest
}: Props) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      aria-disabled={disabled ?? undefined}
      disabled={disabled}
      {...rest}
      style={({ pressed }) => [
        {
          minHeight: MIN_TOUCH,
          minWidth: MIN_TOUCH,
          paddingHorizontal: iconOnly ? 0 : spacing.md,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: spacing.sm,
          backgroundColor: colors[background],
          borderColor: colors.outline,
          borderWidth: 2,
          borderRadius: radius.base,
          opacity: disabled ? 0.5 : 1,
          boxShadow: pressed ? undefined : `2px 2px 0px 0px ${colors.shadow}`,
          transform: pressed ? [{ translateX: 2 }, { translateY: 2 }] : [],
        },
        style,
      ]}>
      {icon && <MaterialIcons name={icon} size={20} color={colors[color]} />}
      {!iconOnly && (
        <Text variant={small ? 'label' : 'labelLg'} color={color} style={{ flexShrink: 1, textAlign: 'center' }}>
          {label}
        </Text>
      )}
    </Pressable>
  );
}

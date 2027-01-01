import { TextInput, View, type TextInputProps } from 'react-native';

import { Text } from '@/components/text';
import { useTheme } from '@/theme/theme-provider';
import { MIN_TOUCH, radius, spacing, typography } from '@/theme/tokens';

export type TextFieldProps = Omit<TextInputProps, 'style'> & {
  label: string;
  error?: string | null;
  /** Keeps the label for screen readers only. */
  hideLabel?: boolean;
  mono?: boolean;
};

export function TextField({ label, error, hideLabel = false, mono = false, ...rest }: TextFieldProps) {
  const { colors } = useTheme();
  return (
    <View style={{ flexGrow: 1, flexShrink: 1, gap: spacing.xs }}>
      {!hideLabel && (
        <Text variant="label" color="textMuted">
          {label}
        </Text>
      )}
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={colors.placeholder}
        {...rest}
        style={[
          mono ? typography.mono : typography.bodyLg,
          {
            minHeight: MIN_TOUCH,
            width: '100%',
            paddingHorizontal: spacing.md,
            paddingVertical: spacing.sm,
            color: colors.text,
            backgroundColor: colors.inset,
            borderColor: error ? colors.error : colors.outline,
            borderWidth: 2,
            borderRadius: radius.base,
          },
        ]}
      />
      {error ? (
        <Text variant="label" color="error" accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}
    </View>
  );
}

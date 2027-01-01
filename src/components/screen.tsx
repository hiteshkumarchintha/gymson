import type { ReactNode } from 'react';
import { KeyboardAvoidingView, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Text } from '@/components/text';
import { useTheme } from '@/theme/theme-provider';
import { MAX_CONTENT_WIDTH, spacing } from '@/theme/tokens';

type Props = {
  eyebrow?: string;
  title: string;
  left?: ReactNode;
  /** Sits directly after the title. */
  afterTitle?: ReactNode;
  right?: ReactNode;
  /** Pinned under the scroll area. Also takes over the bottom safe area. */
  footer?: ReactNode;
  children: ReactNode;
};

const centered = { width: '100%', maxWidth: MAX_CONTENT_WIDTH, alignSelf: 'center' } as const;

/** Header, scrolling body and optional footer, centred on wide screens. */
export function Screen({ eyebrow, title, left, afterTitle, right, footer, children }: Props) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView
      behavior={process.env.EXPO_OS === 'ios' ? 'padding' : undefined}
      style={{
        flex: 1,
        backgroundColor: colors.background,
        paddingLeft: insets.left,
        paddingRight: insets.right,
      }}>
      <View style={{ paddingTop: insets.top, borderBottomWidth: 2, borderColor: colors.outline }}>
        <View
          style={[
            centered,
            {
              flexDirection: 'row',
              alignItems: 'center',
              gap: spacing.sm,
              paddingHorizontal: spacing.lg,
              paddingVertical: spacing.md,
            },
          ]}>
          {left}
          <View style={{ flexShrink: 1 }}>
            {eyebrow && (
              <Text variant="label" color="textMuted">
                {eyebrow}
              </Text>
            )}
            <Text variant="title" accessibilityRole="header">
              {title}
            </Text>
          </View>
          {afterTitle}
          <View style={{ flexGrow: 1 }} />
          {right}
        </View>
      </View>
      <ScrollView
        style={{ flex: 1 }}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[centered, { padding: spacing.lg, gap: spacing.lg }]}>
        {children}
      </ScrollView>
      {footer && (
        <View style={[centered, { padding: spacing.lg, paddingBottom: insets.bottom + spacing.lg }]}>
          {footer}
        </View>
      )}
    </KeyboardAvoidingView>
  );
}

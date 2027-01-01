import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { IconName } from '@/components/button';
import { Text } from '@/components/text';
import { useTheme } from '@/theme/theme-provider';
import { MAX_CONTENT_WIDTH, radius, spacing } from '@/theme/tokens';

const ICONS: Record<string, IconName> = {
  index: 'today',
  weekly: 'bar-chart',
  weight: 'monitor-weight',
  library: 'menu-book',
  profile: 'person',
};

export function TabBar({ state, descriptors, emitter, navigateToTab }: BottomTabBarProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View
      style={{
        backgroundColor: colors.tabBar,
        borderTopWidth: 2,
        borderColor: colors.outline,
        paddingBottom: insets.bottom,
        paddingLeft: insets.left,
        paddingRight: insets.right,
      }}>
      <View
        role="tablist"
        style={{
          flexDirection: 'row',
          gap: spacing.xs,
          padding: spacing.xs,
          width: '100%',
          maxWidth: MAX_CONTENT_WIDTH,
          alignSelf: 'center',
        }}>
        {state.routes.map((route, index) => {
          const focused = state.index === index;
          const label = descriptors[route.key].options.title ?? route.name;
          const color = focused ? 'onLime' : 'textMuted';
          const onPress = () => {
            const event = emitter.emit({
              type: 'tabPress',
              target: route.key,
              canPreventDefault: true,
            });
            if (!focused && !event.defaultPrevented) navigateToTab(route.key);
          };
          return (
            <Pressable
              key={route.key}
              role="tab"
              aria-selected={focused}
              aria-label={label}
              onPress={onPress}
              style={{
                flex: 1,
                minHeight: 52,
                alignItems: 'center',
                justifyContent: 'center',
                gap: 2,
                borderWidth: 2,
                borderRadius: radius.base,
                borderColor: focused ? colors.outline : 'transparent',
                backgroundColor: focused ? colors.lime : 'transparent',
              }}>
              <MaterialIcons name={ICONS[route.name]} size={20} color={colors[color]} />
              <Text variant="label" color={color} numberOfLines={1}>
                {label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

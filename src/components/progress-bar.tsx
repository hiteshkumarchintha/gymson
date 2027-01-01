import { View } from 'react-native';

import { useTheme } from '@/theme/theme-provider';
import { radius, type Colors } from '@/theme/tokens';

type Props = { label: string; value: number | null; target: number; color: keyof Colors; height?: number };

export function ProgressBar({ label, value, target, color, height = 12 }: Props) {
  const { colors } = useTheme();
  const percent = target > 0 ? Math.min(100, ((value ?? 0) / target) * 100) : 0;
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={
        value === null ? { text: 'Unknown' } : { min: 0, max: 100, now: Math.round(percent) }
      }
      style={{
        height,
        backgroundColor: colors.track,
        borderColor: colors.outline,
        borderWidth: height > 8 ? 2 : 1,
        borderRadius: radius.sm,
        overflow: 'hidden',
      }}>
      <View style={{ height: '100%', width: `${percent}%`, backgroundColor: colors[color] }} />
    </View>
  );
}

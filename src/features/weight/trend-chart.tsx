import { useState } from 'react';
import { Pressable, View } from 'react-native';
import Svg, { Circle, Line, Polyline, Text as SvgText } from 'react-native-svg';

import { formatShort } from '@/domain/dates';
import type { WeekWeight } from '@/domain/weight';
import { formatNumber } from '@/lib/format';
import { useTheme } from '@/theme/theme-provider';

const HEIGHT = 180;
export const CHART_PAD = { top: 16, bottom: 12, left: 40, right: 12 };

/** Smallest step from 0.5, 1, 2, 5… that keeps the axis to about four lines. */
function axisStep(range: number) {
  return [0.5, 1, 2, 5, 10, 20, 50].find((step) => range / step <= 4) ?? 100;
}

type Props = { weeks: WeekWeight[]; targetKg: number; selected: number; onSelect: (index: number) => void };

/** Weekly average weight. Weeks without a weigh-in are gaps, joined only by the line. */
export function TrendChart({ weeks, targetKg, selected, onSelect }: Props) {
  const { colors } = useTheme();
  const [width, setWidth] = useState(0);
  const values = weeks.flatMap(({ average }) => (average === null ? [] : [average]));
  const min = Math.min(...values);
  const max = Math.max(...values);
  const step = axisStep(Math.max(1, max - min));
  const low = Math.floor(min / step) * step;
  const high = Math.max(low + step, Math.ceil(max / step) * step);

  const column = (width - CHART_PAD.left - CHART_PAD.right) / weeks.length;
  const x = (index: number) => CHART_PAD.left + column * (index + 0.5);
  const y = (kg: number) => CHART_PAD.top + ((high - kg) / (high - low)) * (HEIGHT - CHART_PAD.top - CHART_PAD.bottom);
  const points = weeks.flatMap(({ average }, index) => (average === null ? [] : [{ index, average }]));
  const ticks = Array.from({ length: Math.round((high - low) / step) + 1 }, (_, index) => low + index * step);
  const label = { fontFamily: 'SpaceMono_400Regular', fontSize: 11, fill: colors.textMuted } as const;

  return (
    <View onLayout={(event) => setWidth(event.nativeEvent.layout.width)} style={{ height: HEIGHT }}>
      {width > 0 && values.length > 0 && (
        <>
          <Svg width={width} height={HEIGHT} aria-hidden>
            {ticks.map((kg) => (
              <Line key={kg} x1={CHART_PAD.left} x2={width - CHART_PAD.right} y1={y(kg)} y2={y(kg)} stroke={colors.track} strokeWidth={1} />
            ))}
            {ticks.map((kg) => (
              <SvgText key={kg} {...label} x={CHART_PAD.left - 8} y={y(kg) + 4} textAnchor="end">
                {formatNumber(kg, step % 1 ? 1 : 0)}
              </SvgText>
            ))}
            {targetKg >= low && targetKg <= high && (
              <>
                <Line x1={CHART_PAD.left} x2={width - CHART_PAD.right} y1={y(targetKg)} y2={y(targetKg)} stroke={colors.textMuted} strokeWidth={1.5} strokeDasharray="6 4" />
                <SvgText {...label} x={width - CHART_PAD.right} y={y(targetKg) - 5} textAnchor="end">
                  {`Goal ${formatNumber(targetKg, 1)}`}
                </SvgText>
              </>
            )}
            <Line x1={x(selected)} x2={x(selected)} y1={CHART_PAD.top} y2={HEIGHT - CHART_PAD.bottom} stroke={colors.textMuted} strokeWidth={1} />
            <Polyline points={points.map(({ index, average }) => `${x(index)},${y(average)}`).join(' ')} fill="none" stroke={colors.text} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
            {points.map(({ index, average }) => (
              <Circle key={index} cx={x(index)} cy={y(average)} r={index === selected ? 8 : 6} fill={colors.lime} stroke={colors.outline} strokeWidth={2} />
            ))}
          </Svg>
          <View style={{ position: 'absolute', top: 0, bottom: 0, left: CHART_PAD.left, right: CHART_PAD.right, flexDirection: 'row' }}>
            {weeks.map(({ start, average }, index) => (
              <Pressable
                key={start}
                accessibilityRole="button"
                accessibilityLabel={`Week of ${formatShort(start)}: ${average === null ? 'no weigh-in' : `${formatNumber(average, 1)} kg average`}`}
                aria-selected={index === selected}
                onPress={() => onSelect(index)}
                style={{ flex: 1 }}
              />
            ))}
          </View>
        </>
      )}
    </View>
  );
}

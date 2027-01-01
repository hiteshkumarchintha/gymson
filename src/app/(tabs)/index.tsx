import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { router, useLocalSearchParams } from 'expo-router';
import type { SQLiteDatabase } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { Pressable, View } from 'react-native';

import { Button, type IconName } from '@/components/button';
import { Card } from '@/components/card';
import { DayPicker } from '@/components/day-picker';
import { Notice } from '@/components/notice';
import { ProgressBar } from '@/components/progress-bar';
import { Screen } from '@/components/screen';
import { Text } from '@/components/text';
import { copyMeal, getFoodLog, MEALS, previousMealDay, type FoodLogEntry, type Meal } from '@/db/log-repository';
import { getTargets } from '@/db/profile-repository';
import { useDbQuery } from '@/db/use-db-query';
import { addWater, getWaterTotal } from '@/db/water-repository';
import { addDays, formatDay, formatShort, isDayKey, type DayKey } from '@/domain/dates';
import { sumNutrients } from '@/domain/nutrition';
import { macroLine } from '@/features/food/food-row';
import { useAction } from '@/hooks/use-action';
import { useToday } from '@/hooks/use-today';
import { formatNumber, unknownNote } from '@/lib/format';
import { useTheme } from '@/theme/theme-provider';
import { MIN_TOUCH, spacing, type Colors } from '@/theme/tokens';

const MEAL_META: Record<Meal, { label: string; icon: IconName; color: keyof Colors }> = {
  breakfast: { label: 'Breakfast', icon: 'wb-sunny', color: 'primary' },
  lunch: { label: 'Lunch', icon: 'lunch-dining', color: 'secondary' },
  dinner: { label: 'Dinner', icon: 'dinner-dining', color: 'tertiary' },
  snacks: { label: 'Snacks', icon: 'cookie', color: 'textMuted' },
};

const MACROS = [
  { key: 'protein', label: 'Protein', color: 'orange' },
  { key: 'carbs', label: 'Carbs', color: 'yellow' },
  { key: 'fat', label: 'Fat', color: 'lavender' },
] as const;

const DETAILS = [
  { key: 'fiber', label: 'Fiber' },
  { key: 'sugar', label: 'Sugar' },
  { key: 'addedSugar', label: 'Added sugar' },
  { key: 'saturatedFat', label: 'Sat. fat' },
] as const;

export default function DailyScreen() {
  const { colors, scheme, setPreference } = useTheme();
  const today = useToday();
  const params = useLocalSearchParams<{ day?: string }>();
  const day = isDayKey(params.day) ? params.day : today;
  // Without a day in the route, the screen moves on to the new day after midnight.
  const setDay = (next: DayKey) => router.setParams({ day: next === today ? undefined : next });
  const [picking, setPicking] = useState(false);
  const { run, busy, error: actionError } = useAction();

  const load = useCallback(
    async (database: SQLiteDatabase) => {
      const [targets, entries, waterMl, previous] = await Promise.all([
        getTargets(database, day),
        getFoodLog(database, day),
        getWaterTotal(database, day),
        Promise.all(MEALS.map((meal) => previousMealDay(database, day, meal))),
      ]);
      return { day, targets, entries, waterMl, previous };
    },
    [day],
  );
  const { db, data, error, retry } = useDbQuery(load);

  const header = {
    eyebrow: 'Daily Nutrition',
    title: formatDay(day),
    left: (
      <Button label="Previous day" icon="chevron-left" iconOnly background="card" color="text" onPress={() => setDay(addDays(day, -1))} />
    ),
    afterTitle: (
      <Button label="Next day" icon="chevron-right" iconOnly background="card" color="text" onPress={() => setDay(addDays(day, 1))} />
    ),
    right: (
      <View style={{ flexDirection: 'row', gap: spacing.sm }}>
        <Button
          label={picking ? 'Close calendar' : 'Choose a date'}
          icon="calendar-month"
          iconOnly
          background="card"
          color="text"
          aria-expanded={picking}
          onPress={() => setPicking(!picking)}
        />
        <Button
          label={scheme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          icon={scheme === 'dark' ? 'light-mode' : 'dark-mode'}
          iconOnly
          background="yellow"
          color="onAccent"
          onPress={() => setPreference(scheme === 'dark' ? 'light' : 'dark')}
        />
      </View>
    ),
  };
  const calendar = picking && (
    <DayPicker
      key={day}
      value={day}
      onChange={(next) => {
        setDay(next);
        setPicking(false);
      }}
    />
  );

  if (error) {
    return (
      <Screen {...header}>
        {calendar}
        <Notice tone="error" message="This day could not be loaded." action={{ label: 'Try again', onPress: retry }} />
      </Screen>
    );
  }
  // Ignore the previous day's numbers while the newly selected day loads.
  if (!data?.targets || data.day !== day) return <Screen {...header}>{calendar}</Screen>;

  const { targets, entries, waterMl, previous } = data;
  const { totals, incomplete } = sumNutrients(entries);
  const remaining = totals.kcal === null ? null : targets.kcal - totals.kcal;
  const isOver = remaining !== null && remaining < 0;

  return (
    <Screen {...header}>
      {calendar}
      {day !== today && <Button label="Back to today" icon="today" background="card" color="text" onPress={() => setDay(today)} />}
      {actionError && <Notice tone="error" message={actionError} />}
      <Card>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' }}>
          <View>
            <Text variant="label" color="textMuted">
              {isOver ? 'Over target' : 'Remaining'}
            </Text>
            <Text variant="display">{formatNumber(remaining === null ? null : Math.abs(remaining))} kcal</Text>
          </View>
          <Text variant="monoSm" color="textMuted">
            {formatNumber(totals.kcal)} / {formatNumber(targets.kcal)}
          </Text>
        </View>
        <ProgressBar label="Calories" value={totals.kcal} target={targets.kcal} color="lime" />
        <View style={{ flexDirection: 'row', gap: spacing.sm }}>
          {MACROS.map(({ key, label, color }) => (
            <View key={key} style={{ flex: 1, gap: spacing.xs }}>
              <Text variant="label" color="textMuted">
                {label}
              </Text>
              <Text variant="mono">
                {formatNumber(totals[key])}/{formatNumber(targets[key])}g
              </Text>
              <ProgressBar label={label} value={totals[key]} target={targets[key]} color={color} height={8} />
            </View>
          ))}
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: spacing.xs }}>
          {DETAILS.map(({ key, label }) => (
            <Text key={key} variant="monoSm" color="textMuted" style={{ width: '50%' }}>
              {label} {formatNumber(totals[key], 1)}
              {totals[key] === null ? '' : 'g'}
              {key === 'fiber' ? ` / ${formatNumber(targets.fiber)}g` : ''}
            </Text>
          ))}
        </View>
        {incomplete.length > 0 && (
          <Text variant="label" color="textMuted">
            {unknownNote(incomplete)}
          </Text>
        )}
      </Card>

      <Card background="blue" shadow={2} style={{ flexDirection: 'row', alignItems: 'center', padding: spacing.md }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Open water log"
          onPress={() => router.push({ pathname: '/water', params: { day } })}
          style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: MIN_TOUCH }}>
          <MaterialIcons name="water-drop" size={20} color={colors.onAccent} />
          <View style={{ flex: 1 }}>
            <Text variant="label" color="onAccent">
              Water · details
            </Text>
            <Text variant="mono" color="onAccent">
              {formatNumber(waterMl)} / {formatNumber(targets.waterMl)} ml
            </Text>
          </View>
        </Pressable>
        <Button label="+250 ml" background="card" color="text" disabled={busy} onPress={() => run(() => addWater(db, day, 250))} />
      </Card>

      <Text variant="headline" accessibilityRole="header">
        Meals
      </Text>
      {MEALS.map((meal, index) => {
        const from = previous[index];
        return (
          <MealCard
            key={meal}
            meal={meal}
            day={day}
            entries={entries.filter((entry) => entry.meal === meal)}
            copyFrom={from}
            busy={busy}
            onCopy={() => from && run(() => copyMeal(db, meal, from, day))}
          />
        );
      })}
    </Screen>
  );
}

type MealCardProps = {
  meal: Meal;
  day: DayKey;
  entries: FoodLogEntry[];
  copyFrom: DayKey | null;
  busy: boolean;
  onCopy: () => void;
};

function MealCard({ meal, day, entries, copyFrom, busy, onCopy }: MealCardProps) {
  const { colors } = useTheme();
  const { label, icon, color } = MEAL_META[meal];
  return (
    <Card shadow={2} style={{ padding: spacing.md }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
        <MaterialIcons name={icon} size={20} color={colors[color]} />
        <View style={{ flex: 1 }}>
          <Text variant="title">{label}</Text>
          <Text variant="label" color="textMuted">
            {entries.length ? `${entries.length} ${entries.length === 1 ? 'item' : 'items'}` : 'Nothing logged yet'}
          </Text>
        </View>
        {entries.length > 0 && <Text variant="mono">{formatNumber(sumNutrients(entries).totals.kcal)} kcal</Text>}
        <Button
          label={`Add food to ${label}`}
          icon="add"
          iconOnly
          onPress={() => router.push({ pathname: '/log-food', params: { meal, day } })}
        />
      </View>
      {entries.map((entry) => (
        <Pressable
          key={entry.id}
          accessibilityRole="button"
          accessibilityLabel={`Edit ${entry.foodName}, ${formatNumber(entry.grams, entry.grams % 1 ? 1 : 0)} grams`}
          onPress={() => router.push({ pathname: '/edit-entry', params: { id: entry.id } })}
          style={{
            minHeight: MIN_TOUCH,
            flexDirection: 'row',
            alignItems: 'center',
            gap: spacing.sm,
            borderTopWidth: 1,
            borderColor: colors.outline,
            paddingTop: spacing.sm,
          }}>
          <View style={{ flex: 1 }}>
            <Text variant="labelLg">{entry.foodName}</Text>
            <Text variant="monoSm" color="textMuted">
              {formatNumber(entry.grams, entry.grams % 1 ? 1 : 0)} g · {macroLine(entry)}
            </Text>
          </View>
          <Text variant="mono">{formatNumber(entry.kcal)} kcal</Text>
          <MaterialIcons name="chevron-right" size={20} color={colors.textMuted} />
        </Pressable>
      ))}
      {entries.length === 0 && copyFrom && (
        <Button
          label={`Copy ${label.toLowerCase()} from ${formatShort(copyFrom)}`}
          icon="content-copy"
          small
          background="inset"
          color="text"
          disabled={busy}
          onPress={onCopy}
        />
      )}
      {entries.length > 0 && (
        <Button
          label="Save as a meal"
          icon="bookmark-add"
          small
          background="inset"
          color="text"
          onPress={() => router.push({ pathname: '/meal-form', params: { day, meal } })}
        />
      )}
    </Card>
  );
}

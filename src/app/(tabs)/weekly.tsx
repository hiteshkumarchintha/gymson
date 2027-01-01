import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { router } from 'expo-router';
import type { SQLiteDatabase } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { Pressable, View } from 'react-native';

import { Badge } from '@/components/badge';
import { Button, type IconName } from '@/components/button';
import { Card } from '@/components/card';
import { Notice } from '@/components/notice';
import { ProgressBar } from '@/components/progress-bar';
import { Screen } from '@/components/screen';
import { Text } from '@/components/text';
import { getFoodLogRange } from '@/db/log-repository';
import { getTargets } from '@/db/profile-repository';
import { useDbQuery } from '@/db/use-db-query';
import { addDays, formatDay, formatShort, weekDays, type DayKey } from '@/domain/dates';
import type { Nutrients } from '@/domain/nutrition';
import { KCAL_PER_GRAM } from '@/domain/targets';
import { CALORIE_TOLERANCE, summarizeWeek, type DaySummary, type WeekSummary } from '@/domain/weekly';
import { useToday } from '@/hooks/use-today';
import { formatGrams, formatNumber, formatSigned, unknownNote } from '@/lib/format';
import { useTheme } from '@/theme/theme-provider';
import { radius, spacing, type Colors } from '@/theme/tokens';

const LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const CHART_HEIGHT = 120;
const MACROS = [
  { key: 'protein', label: 'Protein', color: 'orange' },
  { key: 'carbs', label: 'Carbs', color: 'yellow' },
  { key: 'fat', label: 'Fat', color: 'lavender' },
] as const;

const STATUS: Record<DaySummary['status'], { label: string; color: keyof Colors }> = {
  logged: { label: 'Logged', color: 'lime' },
  partial: { label: 'Partly logged', color: 'yellow' },
  missing: { label: 'Not logged', color: 'inset' },
  upcoming: { label: 'Upcoming', color: 'inset' },
};
const CALORIES: Record<NonNullable<DaySummary['calories']>, { label: string; icon: IconName }> = {
  on: { label: 'on target', icon: 'check' },
  over: { label: 'over target', icon: 'arrow-upward' },
  under: { label: 'under target', icon: 'arrow-downward' },
};

async function loadWeek(db: SQLiteDatabase, monday: DayKey, today: DayKey): Promise<WeekSummary> {
  const days = weekDays(monday);
  const entries = await getFoodLogRange(db, days[0], days[6]);
  const inputs = await Promise.all(
    days.map(async (day) => ({
      day,
      entries: entries.filter((entry) => entry.day === day),
      targets: await getTargets(db, day),
    })),
  );
  return summarizeWeek(inputs, today);
}

export default function WeeklyScreen() {
  const today = useToday();
  const [chosen, setChosen] = useState<DayKey | null>(null);
  const selected = chosen ?? today;
  const monday = weekDays(selected)[0];
  const isThisWeek = monday === weekDays(today)[0];

  const load = useCallback(
    async (db: SQLiteDatabase) => {
      const [week, previous] = await Promise.all([loadWeek(db, monday, today), loadWeek(db, addDays(monday, -7), today)]);
      return { monday, week, previous };
    },
    [monday, today],
  );
  const { data, error, retry } = useDbQuery(load);
  const week = data?.monday === monday ? data.week : null;
  const day = week?.days.find((item) => item.day === selected);

  return (
    <Screen
      eyebrow="Weekly Nutrition"
      title={`${formatShort(monday)} – ${formatShort(addDays(monday, 6))}`}
      left={<Button label="Previous week" icon="chevron-left" iconOnly background="card" color="text" onPress={() => setChosen(addDays(selected, -7))} />}
      right={
        <Button
          label="Next week"
          icon="chevron-right"
          iconOnly
          background="card"
          color="text"
          disabled={isThisWeek}
          onPress={() => {
            const next = addDays(selected, 7);
            setChosen(next > today ? null : next);
          }}
        />
      }>
      {error && <Notice tone="error" message="This week could not be loaded." action={{ label: 'Try again', onPress: retry }} />}
      {week && data && (
        <>
          <AverageCard week={week} previous={data.previous} />
          <DayStrip week={week} selected={selected} today={today} onSelect={setChosen} />
          {day && <DayCard day={day} />}
          {week.loggedDays > 0 ? (
            <>
              <View style={{ flexDirection: 'row', gap: spacing.md }}>
                <HitCard title="Calorie target" hits={week.calorieHits} total={week.loggedDays} note={`within ${CALORIE_TOLERANCE * 100}%`} color="lime" />
                <HitCard title="Protein target" hits={week.proteinHits} total={week.loggedDays} note="target reached" color="orange" />
              </View>
              <MacroCard averages={week.averages} />
            </>
          ) : (
            <Notice message="Nothing is logged this week, so there are no averages to show." />
          )}
          <Text variant="label" color="textMuted">
            Averages and target days use only days with food logged, {week.loggedDays} this week
            {week.days.some((item) => item.day === today && item.totals) ? ', including today so far' : ''}. Days without a log are left out, not
            counted as 0. A value is also left out of its average on days when some food’s amount is unknown.
          </Text>
        </>
      )}
    </Screen>
  );
}

function AverageCard({ week, previous }: { week: WeekSummary; previous: WeekSummary }) {
  const { averages, averageTargetKcal } = week;
  const change = averages.kcal !== null && previous.averages.kcal !== null ? averages.kcal - previous.averages.kcal : null;
  return (
    <Card background="yellow">
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Text variant="label" color="onAccent">
          Daily average
        </Text>
        <Text variant="label" color="onAccent">
          {week.loggedDays}/7 logged
        </Text>
      </View>
      <Text variant="display" color="onAccent">
        {averages.kcal === null ? 'No average yet' : `${formatNumber(averages.kcal)} kcal`}
      </Text>
      <Text variant="mono" color="onAccent">
        {averageTargetKcal === null ? '' : `Target ${formatNumber(averageTargetKcal)} · `}
        {change === null ? 'No earlier week to compare' : `${formatSigned(change)} vs previous week`}
      </Text>
    </Card>
  );
}

type StripProps = { week: WeekSummary; selected: DayKey; today: DayKey; onSelect: (day: DayKey) => void };

/** Calories per day. The dashed mark in each column is that day's target. */
function DayStrip({ week, selected, today, onSelect }: StripProps) {
  const { colors } = useTheme();
  const max = Math.max(1, ...week.days.flatMap(({ totals, targets }) => [totals?.kcal ?? 0, targets?.kcal ?? 0])) * 1.1;
  return (
    <Card>
      <Text variant="title">Target consistency</Text>
      <View style={{ flexDirection: 'row', gap: 6 }}>
        {week.days.map((day, index) => {
          const isSelected = day.day === selected;
          const kcal = day.totals?.kcal ?? null;
          const icon = day.calories && CALORIES[day.calories].icon;
          const state = `${STATUS[day.status].label}${kcal === null ? '' : `, ${formatNumber(kcal)} kcal`}${day.calories ? `, ${CALORIES[day.calories].label}` : ''}`;
          return (
            <Pressable
              key={day.day}
              accessibilityRole="button"
              accessibilityLabel={`${formatDay(day.day)}: ${state}`}
              aria-selected={isSelected}
              disabled={day.day > today && day.status === 'upcoming'}
              onPress={() => onSelect(day.day)}
              style={{ flex: 1, alignItems: 'center', gap: spacing.sm }}>
              <View style={{ height: CHART_HEIGHT, width: '100%', alignItems: 'center', justifyContent: 'flex-end', borderBottomWidth: 2, borderColor: colors.outline }}>
                {kcal !== null && (
                  <View
                    style={{
                      width: '70%',
                      maxWidth: 24,
                      height: Math.max(4, (kcal / max) * CHART_HEIGHT),
                      backgroundColor: colors[STATUS[day.status].color],
                      borderColor: colors.outline,
                      borderWidth: 2,
                      borderBottomWidth: 0,
                      borderTopLeftRadius: radius.sm,
                      borderTopRightRadius: radius.sm,
                    }}
                  />
                )}
                {day.targets && (
                  <View
                    style={{
                      position: 'absolute',
                      bottom: (day.targets.kcal / max) * CHART_HEIGHT,
                      width: '100%',
                      borderTopWidth: 2,
                      borderStyle: 'dashed',
                      borderColor: colors.textMuted,
                    }}
                  />
                )}
              </View>
              <View
                style={{
                  width: '100%',
                  minHeight: 52,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: isSelected ? colors.blue : colors.inset,
                  borderColor: colors.outline,
                  borderWidth: 2,
                  borderStyle: day.totals ? 'solid' : 'dashed',
                  borderRadius: radius.base,
                }}>
                <Text variant="labelLg" color={isSelected ? 'onAccent' : 'text'}>
                  {LETTERS[index]}
                </Text>
                {icon ? (
                  <MaterialIcons name={icon} size={16} color={isSelected ? colors.onAccent : colors.text} />
                ) : (
                  <Text variant="label" color={isSelected ? 'onAccent' : 'textMuted'}>
                    —
                  </Text>
                )}
              </View>
            </Pressable>
          );
        })}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md }}>
        <Key color="lime" label="Logged" />
        <Key color="yellow" label="Partly logged" />
        <Text variant="label" color="textMuted">
          ┄ Daily target
        </Text>
      </View>
    </Card>
  );
}

function Key({ color, label }: { color: keyof Colors; label: string }) {
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs }}>
      <View style={{ width: 12, height: 12, backgroundColor: colors[color], borderColor: colors.outline, borderWidth: 2, borderRadius: 3 }} />
      <Text variant="label" color="textMuted">
        {label}
      </Text>
    </View>
  );
}

function DayCard({ day }: { day: DaySummary }) {
  const { totals, targets, status } = day;
  return (
    <Card>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Text variant="title">{formatDay(day.day)}</Text>
        <Badge label={STATUS[status].label} background={STATUS[status].color} />
      </View>
      {totals && targets ? (
        <>
          <Text variant="headline">
            {formatNumber(totals.kcal)} / {formatNumber(targets.kcal)} kcal
            {day.calories ? ` · ${CALORIES[day.calories].label}` : ''}
          </Text>
          {MACROS.map(({ key, label, color }) => (
            <View key={key} style={{ gap: spacing.xs }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text variant="label" color="textMuted">
                  {label}
                </Text>
                <Text variant="mono">
                  {formatNumber(totals[key])}/{formatNumber(targets[key])}g
                </Text>
              </View>
              <ProgressBar label={label} value={totals[key]} target={targets[key]} color={color} height={8} />
            </View>
          ))}
          {day.incomplete.length > 0 && (
            <Text variant="label" color="textMuted">
              {unknownNote(day.incomplete)}
            </Text>
          )}
        </>
      ) : (
        <Text color="textMuted">Nothing was logged on this day.</Text>
      )}
      <Button
        label="Open this day"
        icon="arrow-forward"
        background="inset"
        color="text"
        onPress={() => router.navigate({ pathname: '/', params: { day: day.day } })}
      />
    </Card>
  );
}

function HitCard({ title, hits, total, note, color }: { title: string; hits: number; total: number; note: string; color: keyof Colors }) {
  return (
    <Card shadow={2} style={{ flex: 1, padding: spacing.md }}>
      <Text variant="label" color="textMuted">
        {title}
      </Text>
      <Text variant="headline">
        {hits} of {total} days
      </Text>
      <ProgressBar label={title} value={hits} target={total} color={color} height={8} />
      <Text variant="label" color="textMuted">
        {note}
      </Text>
    </Card>
  );
}

function MacroCard({ averages }: { averages: Nutrients }) {
  const { colors } = useTheme();
  const energy = MACROS.map(({ key }) => (averages[key] === null ? null : averages[key] * KCAL_PER_GRAM[key]));
  const isComplete = energy.every((value) => value !== null);
  const total = energy.reduce<number>((sum, value) => sum + (value ?? 0), 0);
  return (
    <Card shadow={2}>
      <Text variant="title">Average macros</Text>
      {isComplete && total > 0 && (
        <View style={{ flexDirection: 'row', height: 24, borderWidth: 2, borderColor: colors.outline, borderRadius: radius.sm, overflow: 'hidden' }}>
          {MACROS.map(({ key, color }, index) => (
            <View key={key} style={{ flex: energy[index] ?? 0, backgroundColor: colors[color], borderLeftWidth: index ? 2 : 0, borderColor: colors.outline }} />
          ))}
        </View>
      )}
      {MACROS.map(({ key, label, color }, index) => (
        <View key={key} style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Key color={color} label={label} />
          <Text variant="mono">
            {formatGrams(averages[key])}
            {isComplete && total > 0 ? ` · ${Math.round(((energy[index] ?? 0) / total) * 100)}%` : ''}
          </Text>
        </View>
      ))}
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Text variant="label" color="textMuted">
          Fiber
        </Text>
        <Text variant="mono">{formatGrams(averages.fiber)}</Text>
      </View>
      {isComplete && (
        <Text variant="label" color="textMuted">
          Percentages are shares of energy from macros.
        </Text>
      )}
    </Card>
  );
}

import type { SQLiteDatabase } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { View } from 'react-native';

import { Badge } from '@/components/badge';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { DayPicker } from '@/components/day-picker';
import { Notice } from '@/components/notice';
import { NumberField } from '@/components/number-field';
import { ProgressBar } from '@/components/progress-bar';
import { Screen } from '@/components/screen';
import { Text } from '@/components/text';
import { getProfile, getTargets, saveTargets, type DatedTargets, type Profile } from '@/db/profile-repository';
import { getSetting, setSettings } from '@/db/settings-repository';
import { useDbQuery } from '@/db/use-db-query';
import { addWeight, deleteWeight, getWeights, updateWeight, type WeightEntry } from '@/db/weight-repository';
import { addDays, daysBetween, formatDay, formatShort, isDayKey, type DayKey } from '@/domain/dates';
import { MIN_RECOMMENDED_KCAL, withCalories } from '@/domain/targets';
import { calorieCheckIn, goalProgress, weeklyWeights, type WeekWeight } from '@/domain/weight';
import { CHART_PAD, TrendChart } from '@/features/weight/trend-chart';
import { useAction } from '@/hooks/use-action';
import { useToday } from '@/hooks/use-today';
import { confirm } from '@/lib/confirm';
import { formatNumber, formatSigned, parseDecimal, rangeError, toInput } from '@/lib/format';
import { spacing } from '@/theme/tokens';

const WEEKS = 6;
const RECENT = 8;
const KG = { min: 25, max: 400 };
/** After "Keep", the suggestion stays hidden for a week. */
const SNOOZE_DAYS = 7;

export default function WeightScreen() {
  const today = useToday();
  const load = useCallback(
    async (database: SQLiteDatabase) => {
      const [weights, profile, targets, dismissed] = await Promise.all([
        getWeights(database),
        getProfile(database),
        getTargets(database, today),
        getSetting(database, 'calorieCheckInDismissed'),
      ]);
      return { weights, profile, targets, dismissed };
    },
    [today],
  );
  const { db, data, error, retry } = useDbQuery(load);
  const [editing, setEditing] = useState<WeightEntry | null>(null);
  const [showAll, setShowAll] = useState(false);

  const weights = data?.weights ?? [];
  const weeks = weeklyWeights(weights, today, WEEKS);
  const change = weekChange(weeks, WEEKS - 1);

  return (
    <Screen
      eyebrow="Weight Tracker"
      title="Weekly trend"
      right={change !== null && <Badge label={`${formatSigned(change, 1)} kg this week`} background="lime" />}>
      {error && <Notice tone="error" message="Your weights could not be loaded." action={{ label: 'Try again', onPress: retry }} />}
      {data?.profile && data.targets && (
        <>
          <GoalCard weeks={weeks} weights={weights} profile={data.profile} />
          <WeighInForm key={editing?.id ?? 'new'} db={db} today={today} editing={editing} latestKg={weights[0]?.kg ?? null} onDone={() => setEditing(null)} />
          {weights.length > 0 && <TrendCard weeks={weeks} targetKg={data.profile.targetWeightKg} />}
          <CheckInCard db={db} weeks={weeks} profile={data.profile} targets={data.targets} today={today} dismissed={data.dismissed} />
          <Text variant="headline" accessibilityRole="header">
            Entries
          </Text>
          {weights.length === 0 && <Notice message="No weigh-ins yet. Log your first one above." />}
          {(showAll ? weights : weights.slice(0, RECENT)).map((entry) => (
            <Card key={entry.id} shadow={0} style={{ flexDirection: 'row', alignItems: 'center', padding: spacing.md }}>
              <Text style={{ flex: 1 }}>{formatDay(entry.day)}</Text>
              <Text variant="mono">{formatNumber(entry.kg, 1)} kg</Text>
              <Button label={`Edit ${entry.kg} kg on ${formatDay(entry.day)}`} icon="edit" iconOnly background="card" color="text" onPress={() => setEditing(entry)} />
            </Card>
          ))}
          {weights.length > RECENT && (
            <Button label={showAll ? 'Show fewer' : `Show all ${weights.length}`} background="card" color="text" onPress={() => setShowAll(!showAll)} />
          )}
        </>
      )}
    </Screen>
  );
}

/** Change from the previous week's average, or null when either week has no weigh-in. */
function weekChange(weeks: WeekWeight[], index: number): number | null {
  const current = weeks[index]?.average ?? null;
  const previous = weeks[index - 1]?.average ?? null;
  return current === null || previous === null ? null : current - previous;
}

function GoalCard({ weeks, weights, profile }: { weeks: WeekWeight[]; weights: WeightEntry[]; profile: Profile }) {
  const current = weeks[WEEKS - 1].average;
  const shown = current ?? weights[0]?.kg ?? null;
  const start = weights.at(-1)?.kg ?? null;
  const change = weekChange(weeks, WEEKS - 1);
  return (
    <Card>
      <Text variant="label" color="textMuted">
        {current === null ? 'Latest weigh-in' : 'This week’s average'}
      </Text>
      <Text variant="display">{shown === null ? '—' : `${formatNumber(shown, 1)} kg`}</Text>
      <Text variant="monoSm" color="textMuted">
        {change === null ? 'No previous week to compare' : `${formatSigned(change, 1)} kg vs previous week`}
      </Text>
      {shown !== null && start !== null && (
        <>
          <ProgressBar label="Progress to goal" value={goalProgress(start, shown, profile.targetWeightKg)} target={1} color="lime" />
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text variant="monoSm">Start {formatNumber(start, 1)}</Text>
            <Text variant="monoSm">Goal {formatNumber(profile.targetWeightKg, 1)}</Text>
          </View>
        </>
      )}
    </Card>
  );
}

type FormProps = { db: SQLiteDatabase; today: DayKey; editing: WeightEntry | null; latestKg: number | null; onDone: () => void };

function WeighInForm({ db, today, editing, latestKg, onDone }: FormProps) {
  const [draft, setDraft] = useState<string | null>(editing ? toInput(editing.kg) : null);
  const [day, setDay] = useState<DayKey | null>(editing?.day ?? null);
  const [picking, setPicking] = useState(false);
  const { run, busy, error } = useAction('The weigh-in could not be saved. Please try again.');

  const text = draft ?? toInput(latestKg);
  const kg = parseDecimal(text);
  const problem = text === '' ? null : rangeError(text, KG);
  const date = day ?? today;
  const step = (amount: number) => kg !== null && setDraft(toInput(kg + amount));
  const finish = () => {
    setDraft(null);
    setDay(null);
    onDone();
  };

  const save = () =>
    run(async () => {
      if (kg === null || problem) return;
      await (editing ? updateWeight(db, { ...editing, day: date, kg }) : addWeight(db, date, kg));
      finish();
    });
  const remove = () =>
    run(async () => {
      if (!editing || !(await confirm('Delete this weigh-in?', `${editing.kg} kg on ${formatDay(editing.day)} will be removed.`, 'Delete'))) return;
      await deleteWeight(db, editing.id);
      finish();
    });

  return (
    <Card>
      <Text variant="title">{editing ? 'Edit weigh-in' : 'New weigh-in'}</Text>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: spacing.sm }}>
        <Button label="−0.1" accessibilityLabel="Decrease by 0.1 kg" background="inset" color="text" onPress={() => step(-0.1)} />
        <NumberField label="Weight (kg)" value={text} onChangeText={setDraft} />
        <Button label="+0.1" accessibilityLabel="Increase by 0.1 kg" background="inset" color="text" onPress={() => step(0.1)} />
      </View>
      {problem && <Text color="error">{problem}</Text>}
      <Button label={formatDay(date)} accessibilityLabel={`Date: ${formatDay(date)}. Change`} icon="calendar-month" background="inset" color="text" aria-expanded={picking} onPress={() => setPicking(!picking)} />
      {picking && (
        <DayPicker
          value={date}
          max={today}
          onChange={(next) => {
            setDay(next);
            setPicking(false);
          }}
        />
      )}
      {error && <Notice tone="error" message={error} />}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
        {editing && <Button label="Delete" background="errorContainer" color="onErrorContainer" disabled={busy} onPress={remove} />}
        {editing && <Button label="Cancel" background="card" color="text" onPress={finish} />}
        <Button
          label={editing ? 'Save changes' : kg === null || problem ? 'Log weight' : `Log ${formatNumber(kg, kg * 10 === Math.round(kg * 10) ? 1 : 2)} kg`}
          disabled={busy || kg === null || problem !== null}
          style={{ flexGrow: 1 }}
          onPress={save}
        />
      </View>
    </Card>
  );
}

function TrendCard({ weeks, targetKg }: { weeks: WeekWeight[]; targetKg: number }) {
  const [selected, setSelected] = useState(WEEKS - 1);
  const week = weeks[selected];
  const change = weekChange(weeks, selected);
  return (
    <Card>
      <Text variant="title">{WEEKS}-week trend · weekly average, kg</Text>
      {weeks.every(({ average }) => average === null) ? (
        <Text color="textMuted">No weigh-ins in the last {WEEKS} weeks.</Text>
      ) : (
        <TrendChart weeks={weeks} targetKg={targetKg} selected={selected} onSelect={setSelected} />
      )}
      {/* Lines up with the chart columns. */}
      <View role="radiogroup" aria-label="Week" style={{ flexDirection: 'row', gap: 6, paddingLeft: CHART_PAD.left, paddingRight: CHART_PAD.right }}>
        {weeks.map(({ start }, index) => (
          <Button
            key={start}
            role="radio"
            aria-checked={index === selected}
            label={`W${index + 1}`}
            accessibilityLabel={`Week ${index + 1}, from ${formatShort(start)}`}
            small
            background={index === selected ? 'lime' : 'card'}
            color={index === selected ? 'onLime' : 'text'}
            onPress={() => setSelected(index)}
            style={{ flex: 1, minWidth: 0, paddingHorizontal: 0 }}
          />
        ))}
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: spacing.sm }}>
        <Text variant="labelLg">
          {formatShort(week.start)} – {formatShort(addDays(week.start, 6))}
        </Text>
        <Text variant="mono">{week.average === null ? 'No weigh-in' : `${formatNumber(week.average, 1)} kg`}</Text>
      </View>
      <Text variant="monoSm" color="textMuted">
        {week.count} {week.count === 1 ? 'weigh-in' : 'weigh-ins'}
        {change === null ? '' : ` · ${formatSigned(change, 1)} kg vs week before`}
      </Text>
    </Card>
  );
}

type CheckInProps = { db: SQLiteDatabase; weeks: WeekWeight[]; profile: Profile; targets: DatedTargets; today: DayKey; dismissed: string | null };

function CheckInCard({ db, weeks, profile, targets, today, dismissed }: CheckInProps) {
  const { run, busy, error } = useAction('The target could not be changed. Please try again.');
  const check = calorieCheckIn({
    weeks,
    objective: profile.objective,
    targetWeightKg: profile.targetWeightKg,
    kcal: targets.kcal,
    minKcal: MIN_RECOMMENDED_KCAL[profile.sex],
    daysSinceTargetChange: daysBetween(targets.effectiveFrom, today),
  });
  const isSnoozed = isDayKey(dismissed) && daysBetween(dismissed, today) < SNOOZE_DAYS;
  const trend = 'kgPerWeek' in check ? `Your weekly averages changed by about ${formatSigned(check.kgPerWeek, 2)} kg a week.` : '';
  const message = {
    'not-enough-data': 'Weigh in during at least three different weeks to see how your calories match your goal.',
    'recent-change': 'Your target is less than three weeks old. Give it time to show in your weekly averages.',
    'on-track': `${trend} That fits your objective, so there is nothing to change.`,
    'goal-reached': `${trend} You have reached your target weight. You can choose Maintenance in your profile.`,
    'at-minimum': `${trend} A lower target would go below the suggested minimum, so none is offered. Consider talking to a dietitian.`,
    suggest: check.kind === 'suggest' ? `${trend} For your objective, you could try ${formatNumber(check.kcal)} kcal instead of ${formatNumber(targets.kcal)}. Carbs would take up the difference. This is an estimate, not medical advice.` : '',
  }[check.kind];

  return (
    <Card background="yellow">
      <Text variant="title" color="onAccent">
        Calorie check-in · Optional
      </Text>
      <Text color="onAccent">{check.kind === 'suggest' && isSnoozed ? 'You kept your current target. The next check is in a week.' : message}</Text>
      {error && <Notice tone="error" message={error} />}
      {check.kind === 'suggest' && !isSnoozed && (
        <View style={{ flexDirection: 'row', gap: spacing.sm }}>
          <Button label={`Keep ${formatNumber(targets.kcal)}`} background="card" color="text" disabled={busy} style={{ flex: 1 }} onPress={() => run(() => setSettings(db, { calorieCheckInDismissed: today }))} />
          <Button label={`Approve ${formatNumber(check.kcal)}`} disabled={busy} style={{ flex: 1 }} onPress={() => run(() => saveTargets(db, withCalories(targets, check.kcal)))} />
        </View>
      )}
    </Card>
  );
}

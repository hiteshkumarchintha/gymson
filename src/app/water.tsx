import { useLocalSearchParams } from 'expo-router';
import type { SQLiteDatabase } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { View } from 'react-native';

import { BackButton } from '@/components/back-button';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Notice } from '@/components/notice';
import { NumberField } from '@/components/number-field';
import { ProgressBar } from '@/components/progress-bar';
import { Screen } from '@/components/screen';
import { Text } from '@/components/text';
import { getTargets } from '@/db/profile-repository';
import { useDbQuery } from '@/db/use-db-query';
import { addWater, deleteWater, getWaterEntries, getWaterHistory, updateWater, type WaterEntry } from '@/db/water-repository';
import { formatDay, isDayKey } from '@/domain/dates';
import { useAction } from '@/hooks/use-action';
import { useToday } from '@/hooks/use-today';
import { formatNumber, parseDecimal, rangeError, toInput } from '@/lib/format';
import { spacing } from '@/theme/tokens';

const QUICK_ML = [150, 250, 500, 750];
const ML = { min: 1, max: 5000, integer: true };
const HISTORY_DAYS = 14;

const time = (iso: string) => {
  const date = new Date(iso);
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
};

export default function WaterScreen() {
  const today = useToday();
  const params = useLocalSearchParams<{ day?: string }>();
  const day = isDayKey(params.day) ? params.day : today;
  const [text, setText] = useState('');
  const [editing, setEditing] = useState<WaterEntry | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const { run, busy, error: actionError } = useAction();

  const load = useCallback(
    async (database: SQLiteDatabase) => {
      const [targets, entries, history] = await Promise.all([
        getTargets(database, day),
        getWaterEntries(database, day),
        getWaterHistory(database, day, HISTORY_DAYS),
      ]);
      return { targets, entries, history };
    },
    [day],
  );
  const { db, data, error, retry } = useDbQuery(load);

  const reset = () => {
    setText('');
    setEditing(null);
    setSubmitted(false);
  };
  const save = () => {
    setSubmitted(true);
    const ml = parseDecimal(text);
    if (ml === null || rangeError(text, ML)) return;
    run(async () => {
      await (editing ? updateWater(db, editing.id, ml) : addWater(db, day, ml));
      reset();
    });
  };
  const remove = (entry: WaterEntry) =>
    run(async () => {
      await deleteWater(db, entry.id);
      if (editing?.id === entry.id) reset();
    });

  const target = data?.targets?.waterMl ?? 0;
  const total = data?.entries.reduce((sum, { ml }) => sum + ml, 0) ?? 0;
  return (
    <Screen eyebrow="Water" title={formatDay(day)} left={<BackButton />}>
      {error && <Notice tone="error" message="Your water log could not be loaded." action={{ label: 'Try again', onPress: retry }} />}
      {data && (
        <>
          <Card background="blue">
            <Text variant="display" color="onAccent">
              {formatNumber(total)} ml
            </Text>
            <ProgressBar label="Water" value={total} target={target} color="lime" />
            <Text variant="mono" color="onAccent">
              {total >= target ? 'Target reached' : `${formatNumber(target - total)} ml to go`} · target {formatNumber(target)} ml
            </Text>
          </Card>
          {actionError && <Notice tone="error" message={actionError} />}
          <View style={{ flexDirection: 'row', gap: spacing.sm }}>
            {QUICK_ML.map((ml) => (
              <Button key={ml} label={`+${ml}`} accessibilityLabel={`Add ${ml} ml`} disabled={busy} style={{ flex: 1 }} onPress={() => run(() => addWater(db, day, ml))} />
            ))}
          </View>
          <Card>
            <NumberField
              label={editing ? `Change the ${time(editing.loggedAt)} entry (ml)` : 'Other amount (ml)'}
              value={text}
              onChangeText={setText}
              error={submitted ? rangeError(text, ML) : null}
            />
            <View style={{ flexDirection: 'row', gap: spacing.sm }}>
              {editing && <Button label="Cancel" background="card" color="text" onPress={reset} />}
              <Button label={editing ? 'Save change' : 'Add amount'} disabled={busy} style={{ flex: 1 }} onPress={save} />
            </View>
          </Card>
          <Text variant="headline" accessibilityRole="header">
            Entries
          </Text>
          {data.entries.length === 0 && <Notice message="No water logged for this day." />}
          {data.entries.map((entry) => (
            <Card key={entry.id} shadow={0} style={{ flexDirection: 'row', alignItems: 'center', padding: spacing.md }}>
              <View style={{ flex: 1 }}>
                <Text variant="mono">{formatNumber(entry.ml)} ml</Text>
                <Text variant="monoSm" color="textMuted">
                  {time(entry.loggedAt)}
                </Text>
              </View>
              <Button
                label={`Edit ${entry.ml} ml`}
                icon="edit"
                iconOnly
                background="card"
                color="text"
                onPress={() => {
                  setEditing(entry);
                  setText(toInput(entry.ml));
                }}
              />
              <Button label={`Delete ${entry.ml} ml`} icon="delete-outline" iconOnly background="card" color="text" disabled={busy} onPress={() => remove(entry)} />
            </Card>
          ))}
          {data.history.length > 0 && (
            <Card shadow={0}>
              <Text variant="title">Earlier days</Text>
              {data.history.map((item) => (
                <View key={item.day} style={{ gap: spacing.xs }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                    <Text>{formatDay(item.day)}</Text>
                    <Text variant="mono">{formatNumber(item.total)} ml</Text>
                  </View>
                  <ProgressBar label={formatDay(item.day)} value={item.total} target={target} color="blue" height={8} />
                </View>
              ))}
            </Card>
          )}
        </>
      )}
    </Screen>
  );
}

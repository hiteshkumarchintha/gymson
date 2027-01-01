import { useLocalSearchParams } from 'expo-router';
import type { SQLiteDatabase } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { View } from 'react-native';

import { BackButton, goBack } from '@/components/back-button';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Choices } from '@/components/choices';
import { Notice } from '@/components/notice';
import { Screen } from '@/components/screen';
import { Text } from '@/components/text';
import { deleteLogEntry, getLogEntry, MEALS, snapshotPer100g, updateLogEntry, type FoodLogEntry } from '@/db/log-repository';
import { getTargets } from '@/db/profile-repository';
import { useDbQuery } from '@/db/use-db-query';
import { formatDay } from '@/domain/dates';
import { nutrientsForGrams } from '@/domain/nutrition';
import type { Targets } from '@/domain/targets';
import { NutritionPreview, parseGrams, PortionPicker } from '@/features/food/portion';
import { useAction } from '@/hooks/use-action';
import { confirm } from '@/lib/confirm';
import { capitalize, toInput } from '@/lib/format';
import { spacing } from '@/theme/tokens';

export default function EditEntryScreen() {
  const id = Number(useLocalSearchParams<{ id: string }>().id);
  const load = useCallback(
    async (db: SQLiteDatabase) => {
      const entry = await getLogEntry(db, id);
      return { entry, targets: entry && (await getTargets(db, entry.day)) };
    },
    [id],
  );
  const { db, data, error, retry } = useDbQuery(load);
  if (data?.entry) return <EntryForm key={id} db={db} entry={data.entry} targets={data.targets} />;
  return (
    <Screen title="Edit entry" left={<BackButton />}>
      {error && <Notice tone="error" message="This entry could not be loaded." action={{ label: 'Try again', onPress: retry }} />}
      {data && <Notice message="This entry no longer exists." />}
    </Screen>
  );
}

function EntryForm({ db, entry, targets }: { db: SQLiteDatabase; entry: FoodLogEntry; targets: Targets | null }) {
  const [grams, setGrams] = useState(toInput(entry.grams));
  const [meal, setMeal] = useState(entry.meal);
  const { run, busy, error } = useAction('The change could not be saved. Please try again.');
  const amount = parseGrams(grams);

  const save = () =>
    run(async () => {
      if (amount === null) return;
      await updateLogEntry(db, entry, { grams: amount, meal });
      goBack();
    });
  const remove = () =>
    run(async () => {
      if (!(await confirm('Delete this entry?', `${entry.foodName} will be removed from ${formatDay(entry.day)}.`, 'Delete'))) return;
      await deleteLogEntry(db, entry.id);
      goBack();
    });

  return (
    <Screen
      eyebrow={formatDay(entry.day)}
      title="Edit entry"
      left={<BackButton />}
      footer={
        <View style={{ gap: spacing.sm }}>
          {error && <Notice tone="error" message={error} />}
          <View style={{ flexDirection: 'row', gap: spacing.sm }}>
            <Button label="Delete" icon="delete-outline" background="errorContainer" color="onErrorContainer" disabled={busy} onPress={remove} />
            <Button label="Save changes" icon="check" disabled={busy || amount === null} style={{ flex: 1 }} onPress={save} />
          </View>
        </View>
      }>
      <Card>
        <Text variant="headline">{entry.foodName}</Text>
        <PortionPicker value={grams} onChange={setGrams} />
        <Text variant="label" color="textMuted">
          Meal
        </Text>
        <Choices label="Meal" options={MEALS.map((value) => ({ value, label: capitalize(value) }))} value={meal} onChange={setMeal} columns={4} />
      </Card>
      {amount !== null && <NutritionPreview nutrients={nutrientsForGrams(snapshotPer100g(entry), amount)} targets={targets} />}
      <Text variant="label" color="textMuted">
        Uses the nutrition values from when you logged it.
      </Text>
    </Screen>
  );
}

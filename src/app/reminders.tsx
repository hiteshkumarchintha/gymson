import type { SQLiteDatabase } from 'expo-sqlite';
import { useEffect, useState, type ReactNode } from 'react';
import { AppState, Linking, View } from 'react-native';

import { BackButton } from '@/components/back-button';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Choices } from '@/components/choices';
import { Notice } from '@/components/notice';
import { Screen } from '@/components/screen';
import { Text } from '@/components/text';
import { TextField } from '@/components/text-field';
import { Toggle } from '@/components/toggle';
import { getSetting, setSettings } from '@/db/settings-repository';
import { useDbQuery } from '@/db/use-db-query';
import { MAIN_MEALS, parseTime, readReminderSettings, reminderErrors, type ReminderSettings } from '@/domain/reminders';
import { useAction } from '@/hooks/use-action';
import { capitalize } from '@/lib/format';
import { getReminderPermission, requestReminderPermission, type ReminderPermission } from '@/services/notifications';
import { syncReminders } from '@/services/reminder-sync';
import { spacing } from '@/theme/tokens';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((label, index) => ({ value: String(index + 1), label }));
const INTERVALS = ['1', '2', '3', '4'].map((value) => ({ value, label: `${value} h` }));

const load = async (db: SQLiteDatabase) => readReminderSettings(await getSetting(db, 'reminders'));

export default function RemindersScreen() {
  const { db, data, error, retry } = useDbQuery(load);
  if (data) return <RemindersForm db={db} saved={data} />;
  return (
    <Screen title="Reminders" left={<BackButton fallback="/profile" />}>
      {error && <Notice tone="error" message="Your reminders could not be loaded." action={{ label: 'Try again', onPress: retry }} />}
    </Screen>
  );
}

function usePermission() {
  const [permission, setPermission] = useState<ReminderPermission | null>(null);
  useEffect(() => {
    const refresh = () => getReminderPermission().then(setPermission, console.warn);
    refresh();
    // The user may come back from system settings.
    const subscription = AppState.addEventListener('change', refresh);
    return () => subscription.remove();
  }, []);
  return [permission, setPermission] as const;
}

function RemindersForm({ db, saved }: { db: SQLiteDatabase; saved: ReminderSettings }) {
  const [settings, setSettingsState] = useState(saved);
  const [permission, setPermission] = usePermission();
  const [done, setDone] = useState(false);
  const { run, busy, error } = useAction('Your reminders could not be saved. Please try again.');
  const errors = reminderErrors(settings);

  const change = <K extends keyof ReminderSettings>(key: K, value: Partial<ReminderSettings[K]>) => {
    setDone(false);
    setSettingsState({ ...settings, [key]: { ...settings[key], ...value } });
  };
  const time = (label: string, value: string, onChange: (text: string) => void) => (
    <TextField label={label} value={value} onChangeText={onChange} mono placeholder="HH:MM" maxLength={5} error={parseTime(value) ? null : 'Use 24-hour HH:MM'} />
  );
  const save = () =>
    run(async () => {
      const anyEnabled = Object.values(settings).some(({ enabled }) => enabled);
      if (anyEnabled && permission === 'undetermined') setPermission(await requestReminderPermission());
      await setSettings(db, { reminders: JSON.stringify(settings) });
      await syncReminders(db, { force: true });
      setDone(true);
    });

  if (permission === 'unsupported') {
    return (
      <Screen eyebrow="Settings" title="Reminders" left={<BackButton fallback="/profile" />}>
        <Notice message="Reminders work in the Android and iOS apps. A web page cannot remind you while it is closed." />
      </Screen>
    );
  }
  return (
    <Screen
      eyebrow="Settings"
      title="Reminders"
      left={<BackButton fallback="/profile" />}
      footer={
        <View style={{ gap: spacing.sm }}>
          {error && <Notice tone="error" message={error} />}
          {errors && <Text color="error">{errors}</Text>}
          <Button label={done ? 'Saved' : 'Save reminders'} icon="check" disabled={busy || errors !== null} onPress={save} />
        </View>
      }>
      {permission === 'denied' && (
        <Notice
          tone="error"
          message="Notifications are turned off for Gymson, so reminders cannot appear. Everything else works as usual."
          action={{ label: 'Open device settings', onPress: () => Linking.openSettings() }}
        />
      )}
      <Group label="Meals" hint="Three times a day" value={settings.meals.enabled} onChange={(enabled) => change('meals', { enabled })}>
        {MAIN_MEALS.map((meal) => (
          <View key={meal} style={{ flex: 1 }}>{time(capitalize(meal), settings.meals[meal], (text) => change('meals', { [meal]: text }))}</View>
        ))}
      </Group>
      <Group label="Missed meals" hint="Only when a meal is not logged" value={settings.missed.enabled} onChange={(enabled) => change('missed', { enabled })}>
        {time('Time', settings.missed.time, (text) => change('missed', { time: text }))}
      </Group>
      <Group label="Water" hint="Evenly through the day" value={settings.hydration.enabled} onChange={(enabled) => change('hydration', { enabled })}>
        {time('From', settings.hydration.from, (from) => change('hydration', { from }))}
        {time('Until', settings.hydration.to, (to) => change('hydration', { to }))}
        <View style={{ width: '100%' }}>
          <Choices label="Every" columns={4} options={INTERVALS} value={String(settings.hydration.everyHours)} onChange={(value) => change('hydration', { everyHours: Number(value) })} />
        </View>
      </Group>
      <Group label="Weekly weigh-in" value={settings.weight.enabled} onChange={(enabled) => change('weight', { enabled })}>
        <View style={{ width: '100%' }}>
          <Choices label="Day" options={WEEKDAYS} value={String(settings.weight.weekday)} onChange={(value) => change('weight', { weekday: Number(value) })} />
        </View>
        {time('Time', settings.weight.time, (text) => change('weight', { time: text }))}
      </Group>
      <Group label="End-of-day summary" hint="Calories, protein and water" value={settings.summary.enabled} onChange={(enabled) => change('summary', { enabled })}>
        {time('Time', settings.summary.time, (text) => change('summary', { time: text }))}
      </Group>
      <Text variant="label" color="textMuted">
        Times follow this device’s clock. To save battery, the system may show a reminder a few minutes late. Open Gymson at least every two
        weeks to keep missed-meal and summary reminders coming.
      </Text>
    </Screen>
  );
}

function Group({ children, ...toggle }: { label: string; hint?: string; value: boolean; onChange: (value: boolean) => void; children: ReactNode }) {
  return (
    <Card>
      <Toggle {...toggle} />
      {toggle.value && <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>{children}</View>}
    </Card>
  );
}

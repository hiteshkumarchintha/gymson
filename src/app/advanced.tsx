import Constants from 'expo-constants';
import type { SQLiteDatabase } from 'expo-sqlite';
import { useState } from 'react';
import { ActivityIndicator, Linking, View } from 'react-native';

import { BackButton } from '@/components/back-button';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Notice } from '@/components/notice';
import { Screen } from '@/components/screen';
import { Text } from '@/components/text';
import { TextField } from '@/components/text-field';
import { getDatasets } from '@/db/dataset-repository';
import { getSetting, setSettings } from '@/db/settings-repository';
import { useDbQuery } from '@/db/use-db-query';
import { formatShort, toDayKey } from '@/domain/dates';
import { useAction } from '@/hooks/use-action';
import { formatNumber } from '@/lib/format';
import { backgroundUpdatesAvailable } from '@/services/background-updates';
import { nextCheck, updateFoundation } from '@/services/dataset-updates';
import { useTheme } from '@/theme/theme-provider';
import { spacing } from '@/theme/tokens';

async function load(db: SQLiteDatabase) {
  const [datasets, size, lastCheck, lastSuccess, lastError, lastBackup, lastRestore, apiKey, background] = await Promise.all([
    getDatasets(db),
    db.getFirstAsync<{ bytes: number }>('SELECT page_count * page_size AS bytes FROM pragma_page_count(), pragma_page_size()'),
    getSetting(db, 'datasetLastCheck'),
    getSetting(db, 'datasetLastSuccess'),
    getSetting(db, 'datasetLastError'),
    getSetting(db, 'lastBackup'),
    getSetting(db, 'lastRestore'),
    getSetting(db, 'usdaApiKey'),
    backgroundUpdatesAvailable().catch(() => false),
  ]);
  return { datasets, bytes: size?.bytes ?? null, lastCheck, lastSuccess, lastError, lastBackup, lastRestore, apiKey, background };
}

const moment = (iso: string | null, empty = 'Never') => {
  if (!iso) return empty;
  const date = new Date(iso);
  return `${formatShort(toDayKey(date))} ${date.getFullYear()}, ${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
};

export default function AdvancedScreen() {
  const { colors } = useTheme();
  const { db, data, error, retry } = useDbQuery(load);
  const update = useAction('The update could not be installed. Your foods are unchanged.');
  const [result, setResult] = useState<string | null>(null);

  const check = () =>
    update.run(async () => {
      setResult(null);
      const { status, version } = await updateFoundation(db);
      setResult(status === 'updated' ? `Updated to ${version}.` : `Already up to date (${version}).`);
    });

  const failure = data?.lastError?.split('|');
  return (
    <Screen eyebrow="Settings" title="Advanced" left={<BackButton fallback="/profile" />}>
      {error && <Notice tone="error" message="These details could not be loaded." action={{ label: 'Try again', onPress: retry }} />}
      {data && (
        <>
          <Card>
            <Text variant="title">Food database</Text>
            {data.datasets.length === 0 && <Text color="textMuted">Not set up yet.</Text>}
            {data.datasets.map(({ id, source, version, foods, license }) => (
              <View key={id}>
                <Text variant="labelLg">{source}</Text>
                <Text variant="monoSm" color="textMuted">
                  {version} · {formatNumber(foods)} {foods === 1 ? 'food' : 'foods'} · {license}
                </Text>
              </View>
            ))}
            <Button label="USDA FoodData Central" icon="open-in-new" background="inset" color="text" onPress={() => Linking.openURL('https://fdc.nal.usda.gov/')} />
          </Card>

          <Card>
            <Text variant="title">Updates</Text>
            <Row label="Last check" value={moment(data.lastCheck)} />
            <Row label="Last update installed" value={moment(data.lastSuccess, 'None since install')} />
            <Row label="Next check" value={data.lastCheck ? moment(nextCheck(data.lastCheck).toISOString()) : 'When online'} />
            <Row label="Status" value={update.busy ? 'Checking…' : failure ? 'Last check failed' : data.lastCheck ? 'Up to date' : 'Not checked yet'} />
            {failure && !update.error && <Notice tone="error" message={`${moment(failure[0])}: ${failure.slice(1).join('|')}`} />}
            {update.error && <Notice tone="error" message={update.error} />}
            {result && <Notice tone="success" message={result} />}
            {update.busy && <ActivityIndicator color={colors.text} />}
            <Button label="Check now" icon="refresh" disabled={update.busy} onPress={check} />
            <Text variant="label" color="textMuted">
              Gymson checks weekly for new USDA Foundation Foods. {data.background ? 'The system decides the exact time in the background, and opening the app catches up.' : 'On this device it checks when you open the app.'} Foods you already logged never change.
            </Text>
          </Card>

          <ApiKeyCard key={data.apiKey} db={db} saved={data.apiKey} />

          <Card>
            <Text variant="title">This device</Text>
            <Row label="App version" value={Constants.expoConfig?.version ?? 'Unknown'} />
            <Row label="Storage used" value={data.bytes === null ? 'Unknown' : `${formatNumber(data.bytes / 1_048_576, 1)} MB`} />
            <Row label="Last backup created" value={moment(data.lastBackup)} />
            <Row label="Last restore" value={moment(data.lastRestore)} />
          </Card>
        </>
      )}
    </Screen>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: spacing.md }}>
      <Text color="textMuted">{label}</Text>
      <Text variant="mono" style={{ flexShrink: 1, textAlign: 'right' }}>
        {value}
      </Text>
    </View>
  );
}

function ApiKeyCard({ db, saved }: { db: SQLiteDatabase; saved: string | null }) {
  const [text, setText] = useState(saved ?? '');
  const { run, busy, error } = useAction('The key could not be saved. Please try again.');
  const key = text.trim();
  return (
    <Card>
      <Text variant="title">USDA API key</Text>
      <Text color="textMuted">
        Optional. Online search works without one, but only for a few requests an hour. A personal key is free. It is stored on this device and
        left out of backups.
      </Text>
      <TextField label="API key" value={text} onChangeText={setText} secureTextEntry autoCapitalize="none" autoCorrect={false} />
      {error && <Notice tone="error" message={error} />}
      <View style={{ flexDirection: 'row', gap: spacing.sm }}>
        <Button label="Get a key" icon="open-in-new" background="inset" color="text" style={{ flex: 1 }} onPress={() => Linking.openURL('https://fdc.nal.usda.gov/api-key-signup')} />
        <Button label="Save key" disabled={busy || key === (saved ?? '')} style={{ flex: 1 }} onPress={() => run(() => setSettings(db, { usdaApiKey: key || null }))} />
      </View>
    </Card>
  );
}

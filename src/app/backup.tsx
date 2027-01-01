import { getRandomBytes } from 'expo-crypto';
import type { SQLiteDatabase } from 'expo-sqlite';
import { useState } from 'react';
import { ActivityIndicator } from 'react-native';

import { BackButton } from '@/components/back-button';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Notice } from '@/components/notice';
import { Screen } from '@/components/screen';
import { Text } from '@/components/text';
import { TextField } from '@/components/text-field';
import { createBackup } from '@/db/backup-repository';
import { getSetting, setSettings } from '@/db/settings-repository';
import { useDbQuery } from '@/db/use-db-query';
import { encodeBackup } from '@/domain/backup-format';
import { formatDay, toDayKey } from '@/domain/dates';
import { RestoreCard } from '@/features/backup/restore-card';
import { useAction } from '@/hooks/use-action';
import { canSaveToFolder, saveBackupToFolder, shareBackup } from '@/services/backup-file';
import { useTheme } from '@/theme/theme-provider';

const MIN_PASSWORD = 8;

const load = async (db: SQLiteDatabase) => ({
  lastBackup: await getSetting(db, 'lastBackup'),
  lastRestore: await getSetting(db, 'lastRestore'),
});
const date = (iso: string | null) => (iso ? formatDay(toDayKey(new Date(iso))) : 'never');

export default function BackupScreen() {
  const { db, data } = useDbQuery(load);
  return (
    <Screen eyebrow="Settings" title="Backup & restore" left={<BackButton fallback="/profile" />}>
      <ExportCard db={db} />
      <RestoreCard db={db} replaces />
      {data && (
        <Text variant="monoSm" color="textMuted">
          Last backup created: {date(data.lastBackup)} · Last restore: {date(data.lastRestore)}
        </Text>
      )}
    </Screen>
  );
}

function ExportCard({ db }: { db: SQLiteDatabase }) {
  const { colors } = useTheme();
  const [password, setPassword] = useState('');
  const [done, setDone] = useState(false);
  const { run, busy, error } = useAction('The backup could not be created. Please try again.');
  const passwordError = password !== '' && password.length < MIN_PASSWORD ? `Use at least ${MIN_PASSWORD} characters` : null;

  const exportTo = (target: 'share' | 'folder') =>
    run(async () => {
      setDone(false);
      const backup = await createBackup(db);
      const text = await encodeBackup(backup, password, getRandomBytes);
      const name = `gymson-backup-${toDayKey(new Date())}.json`;
      if (target === 'folder') {
        if (!(await saveBackupToFolder(name, text))) return;
      } else {
        await shareBackup(name, text);
      }
      await setSettings(db, { lastBackup: backup.createdAt });
      setDone(true);
    });

  return (
    <Card>
      <Text variant="title">Save a backup</Text>
      <Text color="textMuted">
        One file with your profile, targets, logs, water, weights, foods, recipes, saved meals and label photos. It stays on this device until
        you put it somewhere.
      </Text>
      <TextField label="Password (optional)" value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" autoComplete="new-password" error={passwordError} />
      <Text variant="label" color="textMuted">
        Without a password, anyone with the file can read it. A forgotten password cannot be recovered.
      </Text>
      {error && <Notice tone="error" message={error} />}
      {done && <Notice tone="success" message="Backup file created. Check that it is where you want it." />}
      {busy && <ActivityIndicator color={colors.text} />}
      <Button
        label={process.env.EXPO_OS === 'web' ? 'Download backup' : 'Share or save file'}
        icon="ios-share"
        disabled={busy || passwordError !== null}
        onPress={() => exportTo('share')}
      />
      {canSaveToFolder && (
        <Button label="Save to a folder" icon="folder-open" background="inset" color="text" disabled={busy || passwordError !== null} onPress={() => exportTo('folder')} />
      )}
    </Card>
  );
}

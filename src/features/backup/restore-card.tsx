import type { SQLiteDatabase } from 'expo-sqlite';
import { useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Notice } from '@/components/notice';
import { Text } from '@/components/text';
import { TextField } from '@/components/text-field';
import { restoreBackup, summarizeBackup } from '@/db/backup-repository';
import { MIGRATIONS } from '@/db/migrations';
import { setSettings } from '@/db/settings-repository';
import { BackupError, decodeBackup, type Backup } from '@/domain/backup-format';
import { formatDay, toDayKey } from '@/domain/dates';
import { useAction } from '@/hooks/use-action';
import { confirm } from '@/lib/confirm';
import { pickBackup } from '@/services/backup-file';
import { useTheme } from '@/theme/theme-provider';

/** Checks a backup file, shows what is in it and restores it. */
export function RestoreCard({ db, replaces }: { db: SQLiteDatabase; replaces: boolean }) {
  const { colors } = useTheme();
  const [file, setFile] = useState<{ name: string; text: string } | null>(null);
  const [backup, setBackup] = useState<Backup | null>(null);
  const [password, setPassword] = useState('');
  const [done, setDone] = useState(false);
  const { run, busy, error, clearError } = useAction('The backup could not be restored. Your data is unchanged.');

  const open = async (text: string, key: string) => {
    setBackup(await decodeBackup(text, key, MIGRATIONS.length));
    setPassword('');
  };
  const choose = () =>
    run(async () => {
      const picked = await pickBackup();
      if (!picked) return;
      setDone(false);
      setBackup(null);
      setFile(null);
      try {
        await open(picked.text, '');
      } catch (cause) {
        if (!(cause instanceof BackupError && cause.code === 'password-required')) throw cause;
        setFile(picked);
      }
    });
  const unlock = () =>
    run(async () => {
      if (!file) return;
      await open(file.text, password);
      setFile(null);
    });
  const restore = () =>
    run(async () => {
      if (!backup) return;
      const isSure =
        !replaces ||
        (await confirm(
          'Replace everything in Gymson?',
          'Your current profile, logs, weights, foods, recipes and saved meals will be replaced by this backup. This cannot be undone.',
          'Replace',
        ));
      if (!isSure) return;
      await restoreBackup(db, backup);
      await setSettings(db, { lastRestore: new Date().toISOString() });
      setBackup(null);
      setDone(true);
    });

  const summary = backup && summarizeBackup(backup);
  return (
    <Card>
      <Text variant="title">Restore a backup</Text>
      <Text color="textMuted">The file is checked first. If anything in it is wrong, nothing changes.</Text>
      <Button label="Choose a backup file" icon="upload-file" background="inset" color="text" disabled={busy} onPress={choose} />
      {file && (
        <View style={{ gap: 12 }}>
          <TextField
            label={`Password for ${file.name}`}
            value={password}
            onChangeText={(text) => {
              setPassword(text);
              clearError();
            }}
            secureTextEntry
            autoCapitalize="none"
          />
          <Button label="Unlock" icon="lock-open" disabled={busy || password === ''} onPress={unlock} />
        </View>
      )}
      {busy && <ActivityIndicator color={colors.text} />}
      {error && <Notice tone="error" message={error} />}
      {backup && summary && (
        <Card background="yellow" shadow={0}>
          <Text variant="labelLg" color="onAccent">
            Backup from {formatDay(toDayKey(new Date(backup.createdAt)))}
          </Text>
          <Text color="onAccent">
            {summary.logEntries} food entries · {summary.weights} weigh-ins · {summary.foods} own foods and recipes
          </Text>
          <Button label={replaces ? 'Replace my data with this' : 'Restore this backup'} icon="restore" background="card" color="text" disabled={busy} onPress={restore} />
        </Card>
      )}
      {done && <Notice tone="success" message="Your backup is restored." />}
    </Card>
  );
}

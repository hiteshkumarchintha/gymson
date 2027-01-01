import { router, type Href } from 'expo-router';
import type { SQLiteDatabase } from 'expo-sqlite';
import { View } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Choices } from '@/components/choices';
import { Screen } from '@/components/screen';
import { Text } from '@/components/text';
import { getTargets } from '@/db/profile-repository';
import { getSetting } from '@/db/settings-repository';
import { useDbQuery } from '@/db/use-db-query';
import { formatDay, toDayKey } from '@/domain/dates';
import { readReminderSettings } from '@/domain/reminders';
import type { Objective } from '@/domain/targets';
import { useProfile } from '@/features/profile/profile-provider';
import { formatNumber } from '@/lib/format';
import { useTheme } from '@/theme/theme-provider';
import { spacing } from '@/theme/tokens';

const THEMES = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
] as const;

const OBJECTIVE: Record<Objective, string> = {
  loss: 'Weight loss',
  gain: 'Muscle gain',
  maintenance: 'Maintenance',
  recomposition: 'Recomposition',
};

const load = async (db: SQLiteDatabase) => ({
  targets: await getTargets(db, toDayKey(new Date())),
  reminders: readReminderSettings(await getSetting(db, 'reminders')),
  lastBackup: await getSetting(db, 'lastBackup'),
});

export default function ProfileScreen() {
  const profile = useProfile();
  const { preference, setPreference } = useTheme();
  const { data } = useDbQuery(load);
  const activeReminders = data ? Object.values(data.reminders).filter(({ enabled }) => enabled).length : 0;

  return (
    <Screen eyebrow="Local Profile" title="Profile & Settings">
      {profile && (
        <Card background="yellow">
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm }}>
            <View style={{ flex: 1 }}>
              <Text variant="title" color="onAccent">
                Personal profile
              </Text>
              <Text variant="mono" color="onAccent">
                {profile.ageYears}y · {profile.sex === 'male' ? 'Male' : 'Female'} · {formatNumber(profile.heightCm, profile.heightCm % 1 ? 1 : 0)} cm
              </Text>
            </View>
            <Button label="Edit" icon="edit" background="card" color="text" onPress={() => router.push('/profile-edit')} />
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
            <Tile label="Objective" value={OBJECTIVE[profile.objective]} />
            <Tile label="Weight" value={`${formatNumber(profile.weightKg, 1)} → ${formatNumber(profile.targetWeightKg, 1)} kg`} />
            <Tile label="Calories" value={`${formatNumber(data?.targets?.kcal ?? null)} kcal`} />
            <Tile label="Protein" value={`${formatNumber(data?.targets?.protein ?? null)} g`} />
          </View>
        </Card>
      )}
      <Card>
        <Text variant="title">Theme</Text>
        <Choices label="Theme" columns={3} selectedColor="yellow" options={THEMES} value={preference} onChange={setPreference} />
      </Card>
      <LinkCard
        title="Reminders"
        text={activeReminders ? `${activeReminders} of 5 turned on` : 'All off'}
        action="Change"
        href="/reminders"
      />
      <LinkCard
        title="Backup & restore"
        text={data?.lastBackup ? `Last backup created ${formatDay(toDayKey(new Date(data.lastBackup)))}` : 'No backup yet. Your data exists only on this device.'}
        action="Open"
        href="/backup"
      />
      <LinkCard title="Advanced" text="Food database, updates and storage" action="Open" href="/advanced" />
      <Text variant="label" color="textMuted">
        Gymson gives estimates for everyday tracking. It is not medical advice.
      </Text>
    </Screen>
  );
}

function Tile({ label, value }: { label: string; value: string }) {
  return (
    <Card shadow={0} style={{ flexGrow: 1, flexBasis: '45%', padding: spacing.md, gap: spacing.xs }}>
      <Text variant="label" color="textMuted">
        {label}
      </Text>
      <Text variant="mono">{value}</Text>
    </Card>
  );
}

function LinkCard({ title, text, action, href }: { title: string; text: string; action: string; href: Href }) {
  return (
    <Card style={{ flexDirection: 'row', alignItems: 'center' }}>
      <View style={{ flex: 1 }}>
        <Text variant="title">{title}</Text>
        <Text color="textMuted">{text}</Text>
      </View>
      <Button label={action} accessibilityLabel={`${action} ${title}`} background="inset" color="text" onPress={() => router.push(href)} />
    </Card>
  );
}

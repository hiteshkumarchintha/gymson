import type { SQLiteDatabase } from 'expo-sqlite';
import { View } from 'react-native';

import { BackButton, goBack } from '@/components/back-button';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Notice } from '@/components/notice';
import { Screen } from '@/components/screen';
import { Text } from '@/components/text';
import { getProfile, getTargets, saveProfile, type Profile } from '@/db/profile-repository';
import { useDbQuery } from '@/db/use-db-query';
import { toDayKey } from '@/domain/dates';
import { recommendTargets, TARGET_FIELDS, totalEnergy, type Targets } from '@/domain/targets';
import { BodyFields, RoutineFields, TargetFields, useProfileForm } from '@/features/profile/profile-form';
import { useAction } from '@/hooks/use-action';
import { formatNumber } from '@/lib/format';
import { spacing } from '@/theme/tokens';

const load = async (db: SQLiteDatabase) => ({
  profile: await getProfile(db),
  targets: await getTargets(db, toDayKey(new Date())),
});

export default function ProfileEditScreen() {
  const { db, data, error, retry } = useDbQuery(load);
  if (data?.profile && data.targets) return <EditForm db={db} saved={data.profile} savedTargets={data.targets} />;
  return (
    <Screen title="Edit profile" left={<BackButton fallback="/profile" />}>
      {error && <Notice tone="error" message="Your profile could not be loaded." action={{ label: 'Try again', onPress: retry }} />}
    </Screen>
  );
}

function EditForm({ db, saved, savedTargets }: { db: SQLiteDatabase; saved: Profile; savedTargets: Targets }) {
  const form = useProfileForm(saved, savedTargets);
  const { run, busy, error } = useAction('Your profile could not be saved. Please try again.');
  const { profile, targets } = form;
  const estimate = profile && recommendTargets(profile);
  const differs = (a: Targets, b: Targets) => TARGET_FIELDS.some(({ key }) => a[key] !== b[key]);

  const save = () => {
    form.setShowErrors(true);
    if (!profile || !targets) return;
    run(async () => {
      await saveProfile(db, profile, differs(targets, savedTargets) ? targets : null);
      goBack('/profile');
    });
  };

  return (
    <Screen
      eyebrow="Local Profile"
      title="Edit profile"
      left={<BackButton fallback="/profile" />}
      footer={
        <View style={{ gap: spacing.sm }}>
          {error && <Notice tone="error" message={error} />}
          {form.showErrors && !(profile && targets) && <Text color="error">Check the marked fields.</Text>}
          <Button label="Save profile" icon="check" disabled={busy} onPress={save} />
        </View>
      }>
      <BodyFields form={form} />
      <RoutineFields form={form} />
      <Text variant="title">Daily targets</Text>
      {profile && estimate && (
        <Card background="yellow" shadow={0}>
          <Text variant="label" color="onAccent">
            Estimate for these details
          </Text>
          <Text variant="mono" color="onAccent">
            {formatNumber(estimate.kcal)} kcal · uses {formatNumber(totalEnergy(profile))} a day
          </Text>
          {(!targets || differs(estimate, targets)) && (
            <Button label="Use estimated targets" background="card" color="text" onPress={() => form.setTargets(estimate)} />
          )}
        </Card>
      )}
      <TargetFields form={form} />
      <Text variant="label" color="textMuted">
        New targets apply from today. Earlier days keep the targets they had.
      </Text>
    </Screen>
  );
}

import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Notice } from '@/components/notice';
import { Screen } from '@/components/screen';
import { Text } from '@/components/text';
import { saveProfile } from '@/db/profile-repository';
import { recommendTargets, restingEnergy, totalEnergy } from '@/domain/targets';
import { RestoreCard } from '@/features/backup/restore-card';
import { BodyFields, RoutineFields, TargetFields, useProfileForm } from '@/features/profile/profile-form';
import { useAction } from '@/hooks/use-action';
import { formatNumber } from '@/lib/format';
import { spacing } from '@/theme/tokens';

const STEPS = [
  {
    title: 'Your body baseline',
    intro: 'No login or account needed. These numbers stay on your device to estimate your daily energy needs.',
    next: 'Continue to routine',
  },
  {
    title: 'Activity & objective',
    intro: 'Pick your weekly training rhythm and primary nutrition direction.',
    next: 'Review daily targets',
  },
  {
    title: 'Confirm your targets',
    intro: 'These are estimates. Adjust any number before starting your daily log.',
    next: 'Start tracking',
  },
];

export default function OnboardingScreen() {
  const db = useSQLiteContext();
  const form = useProfileForm(null, null);
  const [step, setStep] = useState(0);
  const [restoring, setRestoring] = useState(false);
  const { run, busy, error } = useAction('Your profile could not be saved. Please try again.');
  const { profile, targets } = form;

  const next = () => {
    const isValid = [form.bodyValid, profile !== null, targets !== null][step];
    form.setShowErrors(!isValid);
    if (!isValid) return;
    if (step === 0) {
      setStep(1);
    } else if (step === 1 && profile) {
      form.setTargets(recommendTargets(profile));
      setStep(2);
    } else if (profile && targets) {
      // The saved profile switches the app to the main tabs.
      run(() => saveProfile(db, profile, targets));
    }
  };

  if (restoring) {
    return (
      <Screen
        eyebrow="Welcome back"
        title="Restore your data"
        left={<Button label="Back" icon="arrow-back" iconOnly background="card" color="text" onPress={() => setRestoring(false)} />}>
        <RestoreCard db={db} replaces={false} />
      </Screen>
    );
  }

  const { title, intro, next: nextLabel } = STEPS[step];
  return (
    <Screen
      key={step}
      eyebrow={`Step ${step + 1} of ${STEPS.length}`}
      title={title}
      footer={
        <View style={{ gap: spacing.sm }}>
          {error && <Notice tone="error" message={error} />}
          <View style={{ flexDirection: 'row', gap: spacing.sm }}>
            {step > 0 && (
              <Button
                label="Back"
                icon="arrow-back"
                background="card"
                color="text"
                disabled={busy}
                onPress={() => {
                  form.setShowErrors(false);
                  setStep(step - 1);
                }}
              />
            )}
            <Button label={nextLabel} disabled={busy} style={{ flex: 1 }} onPress={next} />
          </View>
        </View>
      }>
      <Text color="textMuted">{intro}</Text>
      {step === 0 && (
        <>
          <BodyFields form={form} />
          <Card background="blue" shadow={0}>
            <Text variant="label" color="onAccent">
              Private by default: all logs, weights and targets stay on this device.
            </Text>
          </Card>
          <Button label="Restore a backup instead" icon="restore" background="card" color="text" onPress={() => setRestoring(true)} />
        </>
      )}
      {step === 1 && <RoutineFields form={form} />}
      {step === 2 && profile && (
        <>
          <Card background="yellow">
            <Text variant="label" color="onAccent">
              Estimated energy use
            </Text>
            <Text variant="mono" color="onAccent">
              Resting {formatNumber(restingEnergy(profile))} · Daily {formatNumber(totalEnergy(profile))} kcal
            </Text>
          </Card>
          <TargetFields form={form} />
        </>
      )}
    </Screen>
  );
}

import { useState } from 'react';
import { View } from 'react-native';

import { type IconName } from '@/components/button';
import { Card } from '@/components/card';
import { Choices } from '@/components/choices';
import { Notice } from '@/components/notice';
import { NumberField } from '@/components/number-field';
import { Text } from '@/components/text';
import type { Profile } from '@/db/profile-repository';
import {
  goalWarning,
  TARGET_FIELDS,
  targetsWarning,
  type ActivityLevel,
  type Objective,
  type Sex,
  type Targets,
} from '@/domain/targets';
import { parseDecimal, rangeError, toInput } from '@/lib/format';
import { spacing } from '@/theme/tokens';

const ACTIVITIES: { value: ActivityLevel; label: string }[] = [
  { value: 'sedentary', label: 'Sedentary · Desk job, little exercise' },
  { value: 'light', label: 'Lightly active · 1–3 workouts / wk' },
  { value: 'moderate', label: 'Moderately active · 3–5 sessions / wk' },
  { value: 'very', label: 'Very active · 6–7 sessions / wk' },
  { value: 'extreme', label: 'Extremely active · Physical job plus daily training' },
];

const OBJECTIVES: { value: Objective; label: string; icon: IconName }[] = [
  { value: 'loss', label: 'Weight loss', icon: 'trending-down' },
  { value: 'gain', label: 'Muscle gain', icon: 'fitness-center' },
  { value: 'maintenance', label: 'Maintenance', icon: 'balance' },
  { value: 'recomposition', label: 'Recomp', icon: 'bolt' },
];

const BODY_FIELDS = {
  ageYears: { label: 'Age (years)', min: 18, max: 120, integer: true },
  heightCm: { label: 'Height (cm)', min: 100, max: 250 },
  weightKg: { label: 'Current (kg)', min: 25, max: 400 },
  targetWeightKg: { label: 'Target (kg)', min: 25, max: 400 },
};
type BodyField = keyof typeof BODY_FIELDS;
const BODY_KEYS = Object.keys(BODY_FIELDS) as BodyField[];

type TargetText = Record<keyof Targets, string>;
const toTargetText = (targets: Targets | null) =>
  Object.fromEntries(TARGET_FIELDS.map(({ key }) => [key, toInput(targets?.[key] ?? null)])) as TargetText;

/** State and validation shared by onboarding and profile editing. */
export function useProfileForm(saved: Profile | null, savedTargets: Targets | null) {
  const [sex, setSex] = useState<Sex | null>(saved?.sex ?? null);
  const [body, setBody] = useState(
    () => Object.fromEntries(BODY_KEYS.map((key) => [key, toInput(saved?.[key] ?? null)])) as Record<BodyField, string>,
  );
  const [activity, setActivity] = useState<ActivityLevel | null>(saved?.activity ?? null);
  const [objective, setObjective] = useState<Objective | null>(saved?.objective ?? null);
  const [targetText, setTargetText] = useState(() => toTargetText(savedTargets));
  const [showErrors, setShowErrors] = useState(false);

  const bodyValid = sex !== null && BODY_KEYS.every((key) => !rangeError(body[key], BODY_FIELDS[key]));
  const number = (key: BodyField) => parseDecimal(body[key])!;
  const profile: Profile | null =
    bodyValid && activity && objective
      ? {
          sex,
          activity,
          objective,
          ageYears: number('ageYears'),
          heightCm: number('heightCm'),
          weightKg: number('weightKg'),
          targetWeightKg: number('targetWeightKg'),
        }
      : null;
  const targets = TARGET_FIELDS.every((field) => !rangeError(targetText[field.key], field))
    ? (Object.fromEntries(TARGET_FIELDS.map(({ key }) => [key, parseDecimal(targetText[key])])) as Targets)
    : null;

  return {
    sex, setSex, body, setBody, activity, setActivity, objective, setObjective, targetText, setTargetText,
    showErrors, setShowErrors, bodyValid, profile, targets,
    setTargets: (next: Targets) => setTargetText(toTargetText(next)),
  };
}
type Form = { form: ReturnType<typeof useProfileForm> };

export function BodyFields({ form }: Form) {
  const field = (key: BodyField) => (
    <NumberField
      label={BODY_FIELDS[key].label}
      value={form.body[key]}
      onChangeText={(text) => form.setBody({ ...form.body, [key]: text })}
      error={form.showErrors ? rangeError(form.body[key], BODY_FIELDS[key]) : null}
    />
  );
  return (
    <>
      <Text variant="label" color="textMuted">
        Biological sex (for the energy formula)
      </Text>
      <Choices
        label="Biological sex"
        columns={2}
        options={[{ value: 'male', label: 'Male', icon: 'male' }, { value: 'female', label: 'Female', icon: 'female' }]}
        value={form.sex}
        onChange={form.setSex}
      />
      {form.showErrors && !form.sex && <Text color="error">Choose one to continue.</Text>}
      <Card style={{ flexDirection: 'row' }}>
        {field('ageYears')}
        {field('heightCm')}
      </Card>
      <Card>
        <Text variant="title">Weight target</Text>
        <View style={{ flexDirection: 'row', gap: spacing.md }}>
          {field('weightKg')}
          {field('targetWeightKg')}
        </View>
      </Card>
    </>
  );
}

export function RoutineFields({ form }: Form) {
  const warning = form.profile && goalWarning(form.profile);
  return (
    <>
      <Text variant="title">Weekly activity</Text>
      <Choices label="Weekly activity" columns={1} options={ACTIVITIES} value={form.activity} onChange={form.setActivity} />
      <Text variant="title">Primary objective</Text>
      <Choices label="Primary objective" columns={2} options={OBJECTIVES} value={form.objective} onChange={form.setObjective} />
      {form.showErrors && (!form.activity || !form.objective) && (
        <Text color="error">Choose an activity level and an objective to continue.</Text>
      )}
      {warning && <Notice message={warning} />}
    </>
  );
}

export function TargetFields({ form }: Form) {
  const warning = form.targets && targetsWarning(form.targets);
  return (
    <Card>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md }}>
        {TARGET_FIELDS.map((field) => (
          <View key={field.key} style={{ flexGrow: 1, flexBasis: '40%' }}>
            <NumberField
              label={field.label}
              value={form.targetText[field.key]}
              onChangeText={(text) => form.setTargetText({ ...form.targetText, [field.key]: text })}
              error={form.showErrors ? rangeError(form.targetText[field.key], field) : null}
            />
          </View>
        ))}
      </View>
      {warning && <Text color="textMuted">{warning} You can keep them as they are.</Text>}
    </Card>
  );
}

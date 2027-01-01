import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext, type SQLiteDatabase } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { View } from 'react-native';

import { BackButton, goBack } from '@/components/back-button';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Choices } from '@/components/choices';
import { Notice } from '@/components/notice';
import { NumberField } from '@/components/number-field';
import { Screen } from '@/components/screen';
import { Text } from '@/components/text';
import { TextField } from '@/components/text-field';
import { getFood, getLabelPhoto, saveFood, type Food } from '@/db/food-repository';
import { useDbQuery } from '@/db/use-db-query';
import type { Preparation } from '@/domain/food-names';
import { nutrientProblem } from '@/domain/food-records';
import { NUTRIENT_KEYS, type Nutrients } from '@/domain/nutrition';
import { UserError } from '@/domain/user-error';
import { useAction } from '@/hooks/use-action';
import { parseDecimal, toInput } from '@/lib/format';
import { radius, spacing } from '@/theme/tokens';

const FIELDS: { key: keyof Nutrients; label: string }[] = [
  { key: 'kcal', label: 'Calories (kcal)' },
  { key: 'protein', label: 'Protein (g)' },
  { key: 'carbs', label: 'Carbs (g)' },
  { key: 'fat', label: 'Fat (g)' },
  { key: 'saturatedFat', label: 'Saturated fat (g)' },
  { key: 'fiber', label: 'Fiber (g)' },
  { key: 'sugar', label: 'Total sugar (g)' },
  { key: 'addedSugar', label: 'Added sugar (g)' },
];
const MAX_PHOTO_CHARS = 4_000_000;

export default function FoodFormScreen() {
  const { id, name, kind } = useLocalSearchParams<{ id?: string; name?: string; kind?: string }>();
  if (id) return <EditFood id={Number(id)} />;
  return <FoodForm initialName={name ?? ''} initialKind={kind === 'packaged' ? 'packaged' : 'custom'} />;
}

function EditFood({ id }: { id: number }) {
  const load = useCallback(
    async (db: SQLiteDatabase) => ({ food: await getFood(db, id), photo: await getLabelPhoto(db, id) }),
    [id],
  );
  const { data, error, retry } = useDbQuery(load);
  if (data?.food && data.food.source === null) return <FoodForm food={data.food} photo={data.photo} />;
  return (
    <Screen title="Edit food" left={<BackButton fallback="/library" />}>
      {error && <Notice tone="error" message="This food could not be loaded." action={{ label: 'Try again', onPress: retry }} />}
      {data && <Notice message="This food cannot be edited." />}
    </Screen>
  );
}

type FormProps = { food?: Food; photo?: string | null; initialName?: string; initialKind?: 'custom' | 'packaged' };

function FoodForm({ food, photo: savedPhoto = null, initialName = '', initialKind = 'custom' }: FormProps) {
  const db = useSQLiteContext();
  const [kind, setKind] = useState<'custom' | 'packaged'>(food?.kind === 'packaged' ? 'packaged' : food ? 'custom' : initialKind);
  const [name, setName] = useState(food?.name ?? initialName);
  const [brand, setBrand] = useState(food?.brand ?? '');
  const [category, setCategory] = useState(food?.category ?? '');
  const [preparation, setPreparation] = useState<Preparation | 'none'>(food?.preparation ?? 'none');
  const [serving, setServing] = useState(toInput(food?.servingGrams ?? null));
  const [basis, setBasis] = useState<'100g' | 'serving'>('100g');
  const [photo, setPhoto] = useState(savedPhoto);
  const [values, setValues] = useState(
    () => Object.fromEntries(NUTRIENT_KEYS.map((key) => [key, toInput(food?.[key] ?? null)])) as Record<keyof Nutrients, string>,
  );
  const [submitted, setSubmitted] = useState(false);
  const { run, busy, error } = useAction('The food could not be saved. Please try again.');

  const servingGrams = parseDecimal(serving);
  const servingValid = servingGrams !== null && servingGrams > 0 && servingGrams <= 5000;
  const servingError = (serving !== '' || basis === 'serving') && !servingValid ? 'Enter the serving in grams' : null;
  const valueError = (key: keyof Nutrients) => (values[key] !== '' && parseDecimal(values[key]) === null ? 'Enter a number' : null);

  // Blank stays null: the value is unknown, not zero.
  const factor = basis === 'serving' && servingValid ? 100 / servingGrams : 1;
  const nutrients = Object.fromEntries(
    NUTRIENT_KEYS.map((key) => {
      const value = parseDecimal(values[key]);
      return [key, value === null ? null : value * factor];
    }),
  ) as Nutrients;
  const problem = nutrientProblem(nutrients);
  const isEmpty = NUTRIENT_KEYS.every((key) => nutrients[key] === null);
  const isValid = name.trim() !== '' && !servingError && !FIELDS.some(({ key }) => valueError(key)) && !problem && !isEmpty;

  const save = () => {
    setSubmitted(true);
    if (!isValid) return;
    run(async () => {
      const id = await saveFood(
        db,
        {
          ...nutrients,
          name: name.trim(),
          kind,
          preparation: preparation === 'none' ? null : preparation,
          brand: brand.trim() || null,
          category: category.trim() || null,
          servingGrams: serving === '' ? null : servingGrams,
          labelPhoto: kind === 'packaged' ? photo : null,
        },
        food?.id,
      );
      if (food) goBack();
      else router.replace({ pathname: '/food/[id]', params: { id } });
    });
  };

  const attachPhoto = (source: 'camera' | 'library') =>
    run(async () => {
      if (source === 'camera' && !(await ImagePicker.requestCameraPermissionsAsync()).granted) {
        throw new UserError('Camera access is off. Allow it in your device settings, or choose a photo instead.');
      }
      const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], base64: true, quality: 0.4 };
      const result = await (source === 'camera' ? ImagePicker.launchCameraAsync(options) : ImagePicker.launchImageLibraryAsync(options));
      const asset = result.assets?.[0];
      if (!asset?.base64) return;
      if (asset.base64.length > MAX_PHOTO_CHARS) throw new UserError('That photo is too large. Crop it or choose a smaller one.');
      // Kept in the database so backups include it.
      setPhoto(`data:${asset.mimeType ?? 'image/jpeg'};base64,${asset.base64}`);
    });

  return (
    <Screen
      eyebrow="Your foods"
      title={food ? 'Edit food' : kind === 'packaged' ? 'New packaged food' : 'New custom food'}
      left={<BackButton fallback="/library" />}
      footer={
        <View style={{ gap: spacing.sm }}>
          {error && <Notice tone="error" message={error} />}
          {submitted && !isValid && <Text color="error">{problem ?? (isEmpty ? 'Enter at least one nutrition value.' : 'Check the marked fields.')}</Text>}
          <Button label="Save food" icon="check" disabled={busy} onPress={save} />
        </View>
      }>
      <Choices
        label="Type"
        columns={2}
        options={[{ value: 'custom', label: 'Custom food' }, { value: 'packaged', label: 'Packaged product' }]}
        value={kind}
        onChange={setKind}
      />
      <Card>
        <TextField label="Name" value={name} onChangeText={setName} error={submitted && !name.trim() ? 'Enter a name' : null} />
        <TextField label="Brand (optional)" value={brand} onChangeText={setBrand} />
        <TextField label="Category (optional)" value={category} onChangeText={setCategory} />
        <Text variant="label" color="textMuted">Preparation</Text>
        <Choices
          label="Preparation"
          columns={3}
          selectedColor="yellow"
          options={[{ value: 'none', label: 'Not stated' }, { value: 'raw', label: 'Raw / dry' }, { value: 'cooked', label: 'Cooked' }]}
          value={preparation}
          onChange={setPreparation}
        />
      </Card>
      <Card>
        <Text variant="title">Nutrition values</Text>
        <Text color="textMuted">Leave anything you don’t know blank. It shows as unknown, never as 0.</Text>
        <Choices
          label="Values are"
          columns={2}
          selectedColor="yellow"
          options={[{ value: '100g', label: 'Per 100 g' }, { value: 'serving', label: 'Per serving' }]}
          value={basis}
          onChange={setBasis}
        />
        <NumberField
          label={basis === 'serving' ? 'Serving size (g)' : 'Serving size (g, optional)'}
          value={serving}
          onChangeText={setServing}
          error={submitted ? servingError : null}
        />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md }}>
          {FIELDS.map(({ key, label }) => (
            <View key={key} style={{ flexGrow: 1, flexBasis: '40%' }}>
              <NumberField label={label} value={values[key]} onChangeText={(text) => setValues({ ...values, [key]: text })} placeholder="Unknown" error={valueError(key)} />
            </View>
          ))}
        </View>
      </Card>
      {kind === 'packaged' && (
        <Card>
          <Text variant="title">Label photo</Text>
          <Text color="textMuted">For your reference only. Gymson does not read values from it.</Text>
          {photo && <Image source={photo} contentFit="contain" accessibilityLabel="Nutrition label" style={{ width: '100%', height: 240, borderRadius: radius.base }} />}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
            {process.env.EXPO_OS !== 'web' && <Button label="Take photo" icon="photo-camera" background="card" color="text" disabled={busy} onPress={() => attachPhoto('camera')} />}
            <Button label="Choose photo" icon="photo-library" background="card" color="text" disabled={busy} onPress={() => attachPhoto('library')} />
            {photo && <Button label="Remove" icon="close" background="card" color="text" onPress={() => setPhoto(null)} />}
          </View>
        </Card>
      )}
    </Screen>
  );
}

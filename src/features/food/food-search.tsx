import { router } from 'expo-router';
import type { SQLiteDatabase } from 'expo-sqlite';
import { useCallback, useDeferredValue, useState, type ReactNode } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { Button } from '@/components/button';
import { Choices } from '@/components/choices';
import { Notice } from '@/components/notice';
import { Text } from '@/components/text';
import { TextField } from '@/components/text-field';
import { saveOnlineFood, type OnlineFood } from '@/db/dataset-repository';
import { getFood, markOpened, searchFoods, type Food, type FoodKind } from '@/db/food-repository';
import { getSetting } from '@/db/settings-repository';
import { useDbQuery } from '@/db/use-db-query';
import { FoodRow } from '@/features/food/food-row';
import { useAction } from '@/hooks/use-action';
import { setUpFoods } from '@/services/food-setup';
import { resolveApiKey, searchBrandedFoods } from '@/services/usda-api';
import { useTheme } from '@/theme/theme-provider';

type Props = {
  onSelect: (food: Food) => void;
  /** Limits results, for example to keep recipes out of recipes. */
  kinds?: FoodKind[];
  placeholder?: string;
  /** Shown until the user types. */
  children?: ReactNode;
};

type Preparation = 'any' | 'raw' | 'cooked';
const PREPARATIONS = [
  { value: 'any', label: 'Any' },
  { value: 'raw', label: 'Raw / dry' },
  { value: 'cooked', label: 'Cooked' },
] as const;

/** Searches foods on the device, with packaged foods from USDA on request. */
export function FoodSearch({ onSelect, kinds, placeholder = 'Search rice, idli, dal, curd…', children }: Props) {
  const { colors } = useTheme();
  const [query, setQuery] = useState('');
  const [preparation, setPreparation] = useState<Preparation>('any');
  const [online, setOnline] = useState<{ query: string; foods: OnlineFood[] } | null>(null);
  const { run, busy, error, clearError } = useAction('The online search did not work. Foods on this device still do.');

  const term = useDeferredValue(query.trim());
  const load = useCallback(
    async (db: SQLiteDatabase) => ({
      term,
      foods: term ? await searchFoods(db, term, { kinds, preparation: preparation === 'any' ? null : preparation }) : [],
      // The bundled foods install in the background on first launch.
      isReady: (await db.getFirstAsync('SELECT 1 FROM datasets LIMIT 1')) !== null,
      setupError: await getSetting(db, 'foodSetupError'),
    }),
    [term, kinds, preparation],
  );
  const { db, data, error: loadError, retry } = useDbQuery(load);

  const choose = (food: Food) => {
    setQuery('');
    setOnline(null);
    onSelect(food);
    // Only feeds the "recent" list, so a failure here must not interrupt logging.
    markOpened(db, food.id).catch(console.warn);
  };
  const searchOnline = () =>
    run(async () => {
      const foods = await searchBrandedFoods(term, resolveApiKey(await getSetting(db, 'usdaApiKey')));
      setOnline({ query: term, foods });
    });
  const chooseOnline = (food: OnlineFood) =>
    run(async () => {
      const saved = await getFood(db, await saveOnlineFood(db, food));
      if (saved) choose(saved);
    });

  const allowsPackaged = !kinds || kinds.includes('packaged');
  const onlineFoods = online?.query === term ? online.foods : null;

  return (
    <>
      <TextField
        label="Search foods"
        hideLabel
        value={query}
        onChangeText={(text) => {
          setQuery(text);
          clearError();
        }}
        placeholder={placeholder}
        autoCorrect={false}
        inputMode="search"
      />
      {!term && children}
      {term !== '' && (
        <>
          <Choices label="Preparation" options={PREPARATIONS} value={preparation} onChange={setPreparation} columns={3} selectedColor="yellow" />
          {loadError && <Notice tone="error" message="Foods could not be loaded." action={{ label: 'Try again', onPress: retry }} />}
          {data && !data.isReady && !data.setupError && <Notice message="Setting up the food database. This happens once and takes a moment." />}
          {data && !data.isReady && data.setupError && (
            <Notice tone="error" message="The food database could not be set up." action={{ label: 'Try again', onPress: () => setUpFoods(db) }} />
          )}
          {data?.term === term && data.foods.length === 0 && data.isReady && (
            <Notice
              message={`No food on this device matches “${term}”.`}
              action={{ label: 'Create a custom food', onPress: () => router.push({ pathname: '/food-form', params: { name: term } }) }}
            />
          )}
          {data?.foods.map((food) => <FoodRow key={food.id} food={food} onPress={() => choose(food)} />)}
          {allowsPackaged && (
            <View style={{ gap: 12 }}>
              {!onlineFoods && (
                <Button label="Search packaged foods online" icon="public" background="blue" color="onAccent" disabled={busy} onPress={searchOnline} />
              )}
              {busy && <ActivityIndicator color={colors.text} />}
              {error && <Notice tone="error" message={error} />}
              {onlineFoods && (
                <Text variant="label" color="textMuted">
                  {onlineFoods.length
                    ? 'Packaged foods from USDA, mostly US products. Choosing one saves it on this device.'
                    : 'USDA has no packaged food with these words.'}
                </Text>
              )}
              {onlineFoods?.map((food) => (
                <FoodRow
                  key={food.recordId}
                  food={{
                    ...food,
                    id: -1,
                    kind: 'packaged',
                    preparation: null,
                    yieldGrams: null,
                    variantKey: null,
                    source: 'USDA',
                    sourceVersion: food.publishedOn,
                    sourceRecordId: food.recordId,
                  }}
                  onPress={() => chooseOnline(food)}
                />
              ))}
            </View>
          )}
        </>
      )}
    </>
  );
}

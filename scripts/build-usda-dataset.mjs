/**
 * Rebuilds src/data/usda-foods.json from USDA FoodData Central downloads (public domain, CC0).
 * Download the JSON zips from https://fdc.nal.usda.gov/download-datasets/, unzip them, then:
 *
 *   node scripts/build-usda-dataset.mjs <foundation.json> <foundation-date> <survey.json> <survey-date> <sr-legacy.json> <sr-date>
 */
import { readFileSync, writeFileSync } from 'node:fs';

import { preparationFromName, variantKey } from '../src/domain/food-names.ts';
import { normalizeFdcNutrients, recordProblem } from '../src/domain/food-records.ts';

const CHUNK = 1000;
const [foundation, foundationDate, survey, surveyDate, legacy, legacyDate] = process.argv.slice(2);
if (!legacyDate) throw new Error('Expected three files, each followed by its release date (YYYY-MM-DD)');

const inputs = [
  ['USDA FoodData Central – Foundation Foods', foundationDate, foundation],
  ['USDA FoodData Central – FNDDS Survey Foods', surveyDate, survey],
  ['USDA FoodData Central – SR Legacy', legacyDate, legacy],
];

const datasets = inputs.map(([source, version, path]) => {
  const foods = Object.values(JSON.parse(readFileSync(path, 'utf8')))[0];
  const seen = new Set();
  const rejected = {};
  const rows = [];
  for (const food of foods) {
    const name = food.description?.replace(/\s+/g, ' ').trim();
    const nutrients = normalizeFdcNutrients(
      (food.foodNutrients ?? []).map((n) => ({ number: n.nutrient?.number, amount: n.amount })),
    );
    const id = String(food.fdcId);
    const problem = seen.has(id) ? 'duplicate id' : recordProblem({ name, nutrients });
    if (problem) {
      rejected[problem] = (rejected[problem] ?? 0) + 1;
      continue;
    }
    seen.add(id);
    const category = food.foodCategory?.description ?? food.wweiaFoodCategory?.wweiaFoodCategoryDescription ?? null;
    const aliases = (food.foodAttributes ?? [])
      .filter((a) => a.foodAttributeType?.name === 'Additional Description' || a.foodAttributeType?.name === 'Common Name')
      .map((a) => a.value)
      .filter((value) => typeof value === 'string')
      .join('; ')
      .slice(0, 300);
    const preparation = preparationFromName(name, category);
    rows.push([
      id, name, category, preparation, preparation && variantKey(name), aliases || null,
      nutrients.kcal, nutrients.protein, nutrients.carbs, nutrients.fat,
      nutrients.fiber, nutrients.sugar, nutrients.addedSugar, nutrients.saturatedFat,
    ]);
  }
  console.log(source, { kept: rows.length, rejected });
  const chunks = [];
  for (let i = 0; i < rows.length; i += CHUNK) chunks.push(JSON.stringify(rows.slice(i, i + CHUNK)));
  // Chunks stay as strings so SQLite can read them with json_each and JS never parses them.
  return { source, version, license: 'CC0 1.0 (public domain)', count: rows.length, chunks };
});

const save = (name, value) => writeFileSync(new URL(`../src/data/${name}`, import.meta.url), `${JSON.stringify(value)}\n`);
save('usda-foods.json', datasets);
// Small file the app reads at every start to see whether the large one is needed.
save('usda-releases.json', datasets.map(({ source, version }) => ({ source, version })));
console.log('Wrote src/data/usda-foods.json and src/data/usda-releases.json');

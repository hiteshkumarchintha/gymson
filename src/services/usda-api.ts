import type { OnlineFood } from '@/db/dataset-repository';
import { normalizeFdcNutrients, recordProblem } from '@/domain/food-records';
import type { Nutrients } from '@/domain/nutrition';
import { UserError } from '@/domain/user-error';

/** FoodData Central is public domain (CC0). Guide: https://fdc.nal.usda.gov/api-guide/ */
const BASE_URL = 'https://api.nal.usda.gov/fdc/v1';
const TIMEOUT_MS = 20_000;
const PAGE_SIZE = 200;

/** USDA's shared demo key. It allows only a few requests an hour, so a personal key is better. */
export const DEMO_KEY = 'DEMO_KEY';
export const resolveApiKey = (saved: string | null) =>
  saved || process.env.EXPO_PUBLIC_USDA_API_KEY || DEMO_KEY;

export class UsdaError extends UserError {}

/** Only search words and filters are ever sent. */
async function request(path: string, params: Record<string, string>, apiKey: string): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const query = new URLSearchParams(params).toString();
    let response: Response;
    try {
      // Basic auth keeps the key out of URLs. Browsers are not allowed to send USDA's X-Api-Key header.
      response = await fetch(`${BASE_URL}${path}?${query}`, {
        headers: { Authorization: `Basic ${btoa(`${apiKey}:`)}` },
        signal: controller.signal,
      });
    } catch {
      throw new UsdaError('USDA could not be reached. Check your internet connection.');
    }
    if (response.status === 403) throw new UsdaError('USDA rejected the API key. Check it in Advanced settings.');
    if (response.status === 429) {
      throw new UsdaError('The USDA request limit was reached. Try later, or add your own free key in Advanced settings.');
    }
    if (!response.ok) throw new UsdaError(`USDA is unavailable right now (error ${response.status}).`);
    try {
      return await response.json();
    } catch {
      throw new UsdaError('USDA sent an unreadable response.');
    }
  } finally {
    clearTimeout(timer);
  }
}

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;
const text = (value: unknown) => (typeof value === 'string' && value.trim() ? value.trim().replace(/\s+/g, ' ') : null);

function readNutrients(items: unknown, numberKey: string, amountKey: string): Nutrients {
  return normalizeFdcNutrients(
    (Array.isArray(items) ? items.filter(isRecord) : []).map((item) => ({
      number: text(item[numberKey]),
      amount: typeof item[amountKey] === 'number' ? item[amountKey] : null,
    })),
  );
}

/** Labels are often in capitals. */
const sentenceCase = (value: string) =>
  value === value.toUpperCase() ? value.charAt(0) + value.slice(1).toLowerCase() : value;

/** Converts a branded search response. Drops anything implausible or measured per 100 ml. */
export function parseBrandedFoods(body: unknown): OnlineFood[] {
  if (!isRecord(body) || !Array.isArray(body.foods)) throw new UsdaError('USDA sent an unexpected response.');
  return body.foods.filter(isRecord).flatMap((food) => {
    const name = text(food.description);
    const nutrients = readNutrients(food.foodNutrients, 'nutrientNumber', 'value');
    // Liquids are listed per 100 ml, which is not the same as per 100 g.
    const unit = text(food.servingSizeUnit)?.toLowerCase();
    if (!name || typeof food.fdcId !== 'number' || (unit !== 'g' && unit !== 'grm') || recordProblem({ name, nutrients })) {
      return [];
    }
    const serving = food.servingSize;
    return [
      {
        ...nutrients,
        recordId: String(food.fdcId),
        name: sentenceCase(name),
        brand: text(food.brandName) ?? text(food.brandOwner),
        category: text(food.foodCategory),
        servingGrams: typeof serving === 'number' && serving > 0 ? serving : null,
        publishedOn: text(food.publishedDate) ?? '',
      },
    ];
  });
}

export async function searchBrandedFoods(query: string, apiKey: string): Promise<OnlineFood[]> {
  return parseBrandedFoods(
    await request('/foods/search', { query, dataType: 'Branded', pageSize: '25', requireAllWords: 'true' }, apiKey),
  );
}

export type FoundationRecord = { id: string; name: string; category: null; publishedOn: string; nutrients: Nutrients };

/** Returns null for a record that is not a plausible Foundation food. */
export function parseFoundationRecord(item: unknown): FoundationRecord | null {
  if (!isRecord(item) || item.dataType !== 'Foundation' || typeof item.fdcId !== 'number') return null;
  const name = text(item.description);
  const publishedOn = text(item.publicationDate);
  const nutrients = readNutrients(item.foodNutrients, 'number', 'amount');
  if (!name || !publishedOn || !/^\d{4}-\d{2}-\d{2}$/.test(publishedOn) || recordProblem({ name, nutrients })) return null;
  return { id: String(item.fdcId), name, category: null, publishedOn, nutrients };
}

async function foundationPage(page: number, size: number, apiKey: string): Promise<unknown[]> {
  const body = await request(
    '/foods/list',
    {
      dataType: 'Foundation',
      pageSize: String(size),
      pageNumber: String(page),
      sortBy: 'publishedDate',
      sortOrder: 'desc',
    },
    apiKey,
  );
  if (!Array.isArray(body)) throw new UsdaError('USDA sent an unexpected response.');
  return body;
}

/** Date of the newest Foundation record. USDA has no release feed, so this stands in for a version number. */
export async function latestFoundationVersion(apiKey: string): Promise<string> {
  const [newest] = await foundationPage(1, 1, apiKey);
  const date = isRecord(newest) ? text(newest.publicationDate) : null;
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new UsdaError('USDA sent an unexpected response.');
  return date;
}

export async function downloadFoundation(apiKey: string): Promise<unknown[]> {
  const items: unknown[] = [];
  for (let page = 1; page <= 20; page++) {
    const batch = await foundationPage(page, PAGE_SIZE, apiKey);
    items.push(...batch);
    if (batch.length < PAGE_SIZE) return items;
  }
  throw new UsdaError('The USDA download was larger than expected.');
}

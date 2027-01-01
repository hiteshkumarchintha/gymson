import type { Nutrients } from '@/domain/nutrition';

/** Missing values render as an em dash, never as 0. */
export function formatNumber(value: number | null, decimals = 0): string {
  if (value === null) return '—';
  const [whole, fraction] = value.toFixed(decimals).split('.');
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return fraction ? `${grouped}.${fraction}` : grouped;
}

/** "12.5 g", or "Unknown" without a value. */
export const formatGrams = (value: number | null) => (value === null ? 'Unknown' : `${formatNumber(value, 1)} g`);

/** "+0.4" or "−0.4", with a real minus sign. */
export const formatSigned = (value: number, decimals = 0) =>
  `${value < 0 ? '−' : '+'}${formatNumber(Math.abs(value), decimals)}`;

/** Accepts "72.5" and "72,5". Returns null for anything that is not a plain number. */
export function parseDecimal(text: string): number | null {
  const normalized = text.trim().replace(',', '.');
  return /^\d+(\.\d*)?$|^\.\d+$/.test(normalized) ? Number(normalized) : null;
}

/** For text inputs: no grouping, at most two decimals. */
export const toInput = (value: number | null) => (value === null ? '' : String(Math.round(value * 100) / 100));

export function rangeError(
  text: string,
  { min, max, integer = false }: { min: number; max: number; integer?: boolean },
): string | null {
  const value = parseDecimal(text);
  if (value === null || value < min || value > max) return `Enter ${min}–${max}`;
  return integer && !Number.isInteger(value) ? 'Enter a whole number' : null;
}

const NUTRIENT_NAMES: Record<keyof Nutrients, string> = {
  kcal: 'calories',
  protein: 'protein',
  carbs: 'carbs',
  fat: 'fat',
  fiber: 'fiber',
  sugar: 'sugar',
  addedSugar: 'added sugar',
  saturatedFat: 'saturated fat',
};
/** Explains why some totals may be low. */
export const unknownNote = (incomplete: (keyof Nutrients)[]) =>
  `Not known for every food: ${incomplete.map((key) => NUTRIENT_NAMES[key]).join(', ')}. Those totals may be low.`;

export const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

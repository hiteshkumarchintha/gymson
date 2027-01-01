export type Preparation = 'raw' | 'cooked';

const COOKED =
  /\b(cooked|boiled|hard-boiled|steamed|roasted|baked|fried|pan-fried|stir-fried|grilled|broiled|braised|stewed|microwaved|poached|scrambled|toasted|simmered|sauteed|rotisserie|barbecued|pan-broiled)\b/;
const RAW = /\b(raw|uncooked|unprepared)\b/;
/** "Dry" only means uncooked for these groups. Dry milk, for example, is not raw milk. */
const DRY_MEANS_RAW = /cereal grains|pasta|legumes/i;

/** Reads the preparation state that a dataset name states. Returns null when it says nothing clear. */
export function preparationFromName(name: string, category: string | null): Preparation | null {
  const text = name.toLowerCase();
  const cooked = COOKED.test(text);
  const raw =
    RAW.test(text) || (!cooked && category !== null && DRY_MEANS_RAW.test(category) && /\bdry\b/.test(text));
  if (cooked === raw) return null;
  return cooked ? 'cooked' : 'raw';
}

const PREPARATION_DETAIL = new RegExp(
  `${COOKED.source}|${RAW.source}|\\b(dry heat|moist heat|dry|drained|with salt( added)?|without salt( added)?|with added salt|without added salt|salt added|no added fat|in water|as ingredient)\\b`,
  'g',
);

/**
 * Groups records of one food that differ only by preparation, so the app can offer
 * "Raw" and "Cooked" for it. Names must match in every other respect.
 */
export function variantKey(name: string): string {
  return name
    .toLowerCase()
    .split(',')
    .map((part) => part.replace(PREPARATION_DETAIL, ' ').replace(/[^a-z0-9%]+/g, ' ').trim())
    .filter(Boolean)
    .sort()
    .join('|');
}

/**
 * Indian and everyday names mapped to the words the datasets use. Vocabulary only:
 * nutrition always comes from the matched record. Each entry must be the same food.
 */
const SYNONYMS: Record<string, string[]> = {
  aloo: ['potato'],
  anda: ['egg'],
  arhar: ['pigeon pea'],
  atta: ['whole wheat flour', 'wheat flour whole-grain'],
  bajra: ['millet'],
  besan: ['chickpea flour'],
  bhindi: ['okra'],
  brinjal: ['eggplant'],
  baingan: ['eggplant'],
  capsicum: ['peppers sweet'],
  chaas: ['buttermilk'],
  chana: ['chickpea'],
  channa: ['chickpea'],
  chapati: ['chappatti', 'roti'],
  chapathi: ['chappatti', 'roti'],
  chawal: ['rice'],
  coriander: ['cilantro', 'coriander'],
  curd: ['yogurt'],
  dahi: ['yogurt'],
  dal: ['lentil', 'dal'],
  daal: ['lentil', 'dal'],
  dhal: ['lentil', 'dal'],
  dosai: ['dosa'],
  gobi: ['cauliflower'],
  gur: ['jaggery'],
  idly: ['idli'],
  imli: ['tamarind'],
  jowar: ['sorghum'],
  kadala: ['chickpea'],
  kela: ['banana'],
  lobia: ['cowpea'],
  maida: ['wheat flour white all-purpose'],
  masoor: ['lentil'],
  matar: ['peas green'],
  methi: ['fenugreek'],
  moong: ['mung bean'],
  mung: ['mung bean'],
  murgh: ['chicken'],
  palak: ['spinach'],
  papaya: ['papaya'],
  pyaz: ['onion'],
  rajma: ['kidney bean'],
  roti: ['roti', 'chappatti'],
  sooji: ['semolina'],
  suji: ['semolina'],
  rava: ['semolina'],
  tamatar: ['tomato'],
  toor: ['pigeon pea'],
  tur: ['pigeon pea'],
  urad: ['mungo bean'],
  vada: ['vada'],
};

/** Splits a query into terms. Each term is a list of alternatives; each alternative is words that must all match. */
export function searchTerms(query: string): string[][][] {
  return query
    .toLowerCase()
    .split(/[^\p{L}\p{N}%]+/u)
    .filter(Boolean)
    .slice(0, 8)
    .map((word) => [word, ...(SYNONYMS[word] ?? [])].map((option) => option.split(' ')));
}

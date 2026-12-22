export type GroceryAisle =
  | 'Produce'
  | 'Meat & Seafood'
  | 'Dairy & Eggs'
  | 'Bakery'
  | 'Frozen'
  | 'Spices & Condiments'
  | 'Pantry & Dry Goods'
  | 'Beverages'
  | 'Household & Other';

export interface ParsedIngredient {
  raw: string;
  quantity: number | null;
  unit: string;
  item: string;
  aisle: GroceryAisle;
}

export interface MergeIngredientInput {
  ingredient: ParsedIngredient;
  multiplier?: number;
  sourceTitle?: string;
}

export interface MergedIngredient extends ParsedIngredient {
  sources: string[];
}

const UNICODE_FRACTIONS: Record<string, number> = {
  '¼': 0.25,
  '½': 0.5,
  '¾': 0.75,
  '⅓': 1 / 3,
  '⅔': 2 / 3,
  '⅛': 0.125,
  '⅜': 0.375,
  '⅝': 0.625,
  '⅞': 0.875,
};

const WORD_QUANTITIES = new Map<string, number>([
  ['a', 1], ['an', 1], ['one', 1], ['two', 2], ['three', 3],
  ['four', 4], ['five', 5], ['six', 6], ['seven', 7], ['eight', 8],
  ['nine', 9], ['ten', 10], ['eleven', 11], ['twelve', 12],
  ['half', 0.5], ['quarter', 0.25],
]);

// Here the first word describes the product, not how much to buy.
const NUMBERED_PRODUCT = /^(?:half\s+(?:and|&)\s+half|five\s+spice\s+powder|four\s+cheese\s+blend)\b/i;

const UNIT_ALIASES: Record<string, string> = {
  tbsp: 'tbsp',
  tablespoon: 'tbsp',
  tablespoons: 'tbsp',
  tbs: 'tbsp',
  tsp: 'tsp',
  teaspoon: 'tsp',
  teaspoons: 'tsp',
  c: 'cup',
  cup: 'cup',
  cups: 'cup',
  oz: 'oz',
  ounce: 'oz',
  ounces: 'oz',
  lb: 'lb',
  lbs: 'lb',
  pound: 'lb',
  pounds: 'lb',
  g: 'g',
  gram: 'g',
  grams: 'g',
  kg: 'kg',
  kilogram: 'kg',
  kilograms: 'kg',
  ml: 'ml',
  milliliter: 'ml',
  milliliters: 'ml',
  l: 'l',
  liter: 'l',
  liters: 'l',
  clove: 'clove',
  cloves: 'clove',
  can: 'can',
  cans: 'can',
  jar: 'jar',
  jars: 'jar',
  pkg: 'package',
  package: 'package',
  packages: 'package',
  bunch: 'bunch',
  bunches: 'bunch',
  slice: 'slice',
  slices: 'slice',
  pinch: 'pinch',
  stalk: 'stalk',
  stalks: 'stalk',
  head: 'head',
  heads: 'head',
};

const AISLE_KEYWORDS: { aisle: GroceryAisle; words: string[] }[] = [
  {
    aisle: 'Produce',
    words: [
      'onion', 'garlic', 'tomato', 'lettuce', 'spinach', 'kale', 'carrot', 'celery', 'potato',
      'sweet potato', 'avocado', 'lemon', 'lime', 'apple', 'banana', 'berry', 'berries',
      'strawberry', 'blueberry', 'cilantro', 'parsley', 'basil', 'ginger', 'pepper', 'bell pepper',
      'jalapeno', 'cucumber', 'zucchini', 'broccoli', 'cauliflower', 'mushroom', 'scallion',
      'green onion', 'shallot', 'cabbage', 'corn', 'asparagus', 'herbs', 'mint', 'thyme', 'rosemary',
    ],
  },
  {
    aisle: 'Meat & Seafood',
    words: [
      'chicken', 'beef', 'steak', 'pork', 'bacon', 'sausage', 'turkey', 'lamb', 'salmon',
      'shrimp', 'cod', 'tuna', 'tilapia', 'fish', 'ground beef', 'ground turkey', 'ham', 'prosciutto',
    ],
  },
  {
    aisle: 'Dairy & Eggs',
    words: [
      'milk', 'butter', 'egg', 'eggs', 'cheese', 'cheddar', 'mozzarella', 'parmesan', 'feta',
      'yogurt', 'greek yogurt', 'cream', 'heavy cream', 'sour cream', 'cream cheese', 'half and half',
    ],
  },
  {
    aisle: 'Bakery',
    words: [
      'bread', 'tortilla', 'tortillas', 'bun', 'buns', 'bagel', 'pita', 'naan', 'roll', 'rolls', 'croissant',
    ],
  },
  {
    aisle: 'Frozen',
    words: ['frozen', 'ice cream', 'peas', 'tater tots', 'puff pastry'],
  },
  {
    aisle: 'Spices & Condiments',
    words: [
      'salt', 'black pepper', 'cumin', 'paprika', 'chili powder', 'oregano', 'cinnamon', 'nutmeg',
      'turmeric', 'cayenne', 'garlic powder', 'onion powder', 'soy sauce', 'vinegar', 'mustard',
      'ketchup', 'mayo', 'mayonnaise', 'hot sauce', 'sriracha', 'honey', 'maple syrup', 'vanilla',
      'olive oil', 'sesame oil', 'vegetable oil', 'salsa', 'worcestershire', 'fish sauce',
    ],
  },
  {
    aisle: 'Pantry & Dry Goods',
    words: [
      'rice', 'pasta', 'spaghetti', 'noodle', 'noodles', 'flour', 'sugar', 'brown sugar',
      'baking powder', 'baking soda', 'oats', 'quinoa', 'beans', 'black beans', 'chickpeas',
      'lentils', 'broth', 'stock', 'tomato paste', 'diced tomatoes', 'crushed tomatoes',
      'coconut milk', 'peanut butter', 'almond', 'walnut', 'pecan', 'breadcrumbs', 'panko',
    ],
  },
  {
    aisle: 'Beverages',
    words: ['juice', 'coffee', 'tea', 'sparkling water', 'soda', 'wine'],
  },
];

/**
 * Classifies an ingredient or grocery item into a standard supermarket aisle.
 */
export function classifyAisle(itemText: string): GroceryAisle {
  const lower = itemText.toLowerCase();
  for (const group of AISLE_KEYWORDS) {
    if (group.words.some((w) => lower.includes(w))) {
      return group.aisle;
    }
  }
  return 'Household & Other';
}

function parseNumericToken(token: string): number | null {
  const cleaned = token.trim();
  for (const [glyph, val] of Object.entries(UNICODE_FRACTIONS)) {
    if (cleaned === glyph) return val;
    if (cleaned.endsWith(glyph)) {
      const whole = parseFloat(cleaned.slice(0, -1).trim());
      return Number.isFinite(whole) ? whole + val : val;
    }
  }
  if (/^\d+\s+\d+\/\d+$/.test(cleaned)) {
    const [wholeStr, fracStr] = cleaned.split(/\s+/);
    const [num, den] = fracStr.split('/').map(Number);
    if (den !== 0) return Number(wholeStr) + num / den;
  }
  if (/^\d+\/\d+$/.test(cleaned)) {
    const [num, den] = cleaned.split('/').map(Number);
    if (den !== 0) return num / den;
  }
  if (/^\d+(?:\.\d+)?-\d+(?:\.\d+)?$/.test(cleaned)) {
    const [low, high] = cleaned.split('-').map(Number);
    return (low + high) / 2;
  }
  const parsed = Number(cleaned);
  return Number.isFinite(parsed) ? parsed : null;
}

/**
 * Parses a single natural-language recipe ingredient line into structured data.
 */
export function parseIngredientLine(rawLine: string): ParsedIngredient {
  const raw = rawLine.replace(/^[\s•*\-–]+/, '').trim();
  if (!raw) {
    return { raw: '', quantity: null, unit: '', item: '', aisle: 'Household & Other' };
  }

  const qtyMatch = raw.match(
    /^(\d+\s+\d+\/\d+|\d+\/\d+|\d+(?:\.\d+)?-\d+(?:\.\d+)?|\d+(?:\.\d+)?(?:\s*[¼½¾⅓⅔⅛⅜⅝⅞])?|[¼½¾⅓⅔⅛⅜⅝⅞])\s*(.*)$/
  );

  let quantity: number | null = null;
  let remainder = raw;

  if (qtyMatch) {
    quantity = parseNumericToken(qtyMatch[1]);
    remainder = qtyMatch[2].trim();
  } else if (!NUMBERED_PRODUCT.test(raw)) {
    // "a half cup" is half a cup, but "a half and half" is one item.
    const afterArticle = raw.replace(/^a\s+/i, '');
    const text = /^(?:half|quarter)\s/i.test(afterArticle) && !NUMBERED_PRODUCT.test(afterArticle)
      ? afterArticle
      : raw;
    // Only consume a whole word, never the start of an item like "five-spice".
    const word = text.match(/^([a-z]+)(?:\s+|$)/i);
    if (word) {
      quantity = WORD_QUANTITIES.get(word[1].toLowerCase()) ?? null;
      if (quantity !== null) remainder = text.slice(word[0].length);
    }
  }

  let unit = '';
  const unitMatch = remainder.match(/^([a-zA-Z]+)\.?\s+(.*)$/);
  if (unitMatch) {
    const candidate = unitMatch[1].toLowerCase();
    if (UNIT_ALIASES[candidate]) {
      unit = UNIT_ALIASES[candidate];
      remainder = unitMatch[2].trim();
    }
  }

  const itemClean = remainder
    .replace(/\([^)]*\)/g, '')
    .split(',')[0]
    .replace(/\b(finely|freshly|roughly|thinly|chopped|diced|minced|sliced|grated|peeled|optional|to taste)\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim();

  const item = itemClean || remainder;
  return {
    raw,
    quantity: quantity !== null ? Math.round(quantity * 100) / 100 : null,
    unit,
    item,
    aisle: classifyAisle(item),
  };
}

/**
 * Normalizes an item + unit pair into a deduplication key.
 */
export function normalizeItemKey(item: string, unit: string): string {
  const singular = item
    .toLowerCase()
    .trim()
    .replace(/ies$/, 'y')
    .replace(/oes$/, 'o')
    .replace(/s$/, '');
  return `${singular}::${unit.toLowerCase()}`;
}

/**
 * Merges and scales parsed ingredients across multiple recipes, sorted by aisle.
 */
export function mergeIngredients(ingredients: MergeIngredientInput[]): MergedIngredient[] {
  const map = new Map<string, MergedIngredient>();

  for (const entry of ingredients) {
    const mult = entry.multiplier ?? 1;
    const ing = entry.ingredient;
    if (!ing.item) continue;
    const key = normalizeItemKey(ing.item, ing.unit);
    const scaledQty = ing.quantity !== null ? Math.round(ing.quantity * mult * 100) / 100 : null;
    const existing = map.get(key);
    if (existing) {
      if (existing.quantity !== null && scaledQty !== null) {
        existing.quantity = Math.round((existing.quantity + scaledQty) * 100) / 100;
      } else if (scaledQty !== null) {
        existing.quantity = scaledQty;
      }
      if (entry.sourceTitle && !existing.sources.includes(entry.sourceTitle)) {
        existing.sources.push(entry.sourceTitle);
      }
    } else {
      map.set(key, {
        ...ing,
        quantity: scaledQty,
        sources: entry.sourceTitle ? [entry.sourceTitle] : [],
      });
    }
  }

  return Array.from(map.values()).sort(
    (a, b) => a.aisle.localeCompare(b.aisle) || a.item.localeCompare(b.item)
  );
}

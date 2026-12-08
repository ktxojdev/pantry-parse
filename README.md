# @ktxojdev/pantry-parse

A zero-dependency TypeScript parser for natural-language recipe ingredient lines, Unicode and ASCII fractions, unit normalization, grocery aisle classification, and multi-recipe shopping list merging.

## Installation

Install directly from GitHub:

```bash
npm install github:ktxojdev/pantry-parse
```

Or via GitHub Packages (`https://npm.pkg.github.com`):

```bash
# In your .npmrc:
# @ktxojdev:registry=https://npm.pkg.github.com
npm install @ktxojdev/pantry-parse
```

## Usage

```ts
import { parseIngredientLine, mergeIngredients, classifyAisle } from '@ktxojdev/pantry-parse';

const line1 = parseIngredientLine('1½ cups flour');
// { raw: '1½ cups flour', quantity: 1.5, unit: 'cup', item: 'flour', aisle: 'Pantry & Dry Goods' }

const line2 = parseIngredientLine('1 1/2 lbs ground beef, browned');
// { raw: '1 1/2 lbs ground beef, browned', quantity: 1.5, unit: 'lb', item: 'ground beef', aisle: 'Meat & Seafood' }

const groceryList = mergeIngredients([
  { ingredient: parseIngredientLine('1 cup milk'), multiplier: 2, sourceTitle: 'Pancakes' },
  { ingredient: parseIngredientLine('0.5 cup milk'), sourceTitle: 'Omelette' },
]);
// [{ raw: '1 cup milk', quantity: 2.5, unit: 'cup', item: 'milk', aisle: 'Dairy & Eggs', sources: ['Pancakes', 'Omelette'] }]

const aisle = classifyAisle('paper towels');
// 'Household & Other'

const customAisle = classifyAisle('white miso paste', {
  'miso paste': 'Spices & Condiments',
});
// 'Spices & Condiments'
```

## API

- `parseIngredientLine(rawLine: string, customKeywords?: AisleKeywordOverrides): ParsedIngredient` — Parses quantities (integers, decimals, ASCII fractions, Unicode fractions, ranges), normalizes common unit aliases (`tbsp`, `tsp`, `cup`, `oz`, `lb`, `g`, `kg`, `ml`, `l`, etc.), strips prep notes, and classifies the aisle (optionally applying custom keyword overrides).
- `classifyAisle(itemText: string, customKeywords?: AisleKeywordOverrides): GroceryAisle` — Maps an item string to one of 9 supermarket aisles. Optional `customKeywords` (`Record<string, GroceryAisle>`) are matched case-insensitively before built-in aisle keywords.
- `normalizeItemKey(item: string, unit: string): string` — Produces a normalized deduplication key (`singularItem::unit`).
- `mergeIngredients(ingredients: MergeIngredientInput[]): MergedIngredient[]` — Scales quantities by `multiplier`, merges matching items, tracks `sources`, and sorts by aisle then item name.

## Contributing

Contributions are welcome! See [CONTRIBUTING.md](./CONTRIBUTING.md) and check open [`good first issue`](https://github.com/ktxojdev/pantry-parse/labels/good%20first%20issue) tickets.

## License

MIT — see [LICENSE](./LICENSE).

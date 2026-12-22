import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  classifyAisle,
  mergeIngredients,
  normalizeItemKey,
  parseIngredientLine,
} from '../src/index.js';

describe('parseIngredientLine', () => {
  it('parses standard quantity, unit, item, and strips prep notes', () => {
    const parsed = parseIngredientLine('2 tbsp olive oil, extra virgin');
    assert.equal(parsed.quantity, 2);
    assert.equal(parsed.unit, 'tbsp');
    assert.equal(parsed.item, 'olive oil');
    assert.equal(parsed.aisle, 'Spices & Condiments');
  });

  it('parses leading quantity words before identifying units and items', () => {
    const cases = [
      ['one onion', 1, '', 'onion'],
      ['two cloves garlic', 2, 'clove', 'garlic'],
      ['half cup milk', 0.5, 'cup', 'milk'],
      ['quarter teaspoon salt', 0.25, 'tsp', 'salt'],
      ['a pinch pepper', 1, 'pinch', 'pepper'],
      ['An apple', 1, '', 'apple'],
      ['• TWO   cups flour, sifted', 2, 'cup', 'flour'],
    ] as const;
    for (const [line, quantity, unit, item] of cases) {
      const parsed = parseIngredientLine(line);
      assert.equal(parsed.quantity, quantity, line);
      assert.equal(parsed.unit, unit, line);
      assert.equal(parsed.item, item, line);
    }
  });

  it('recognizes the whole numbers from one through twelve', () => {
    const words = [
      'one', 'two', 'three', 'four', 'five', 'six',
      'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve',
    ];
    words.forEach((word, i) => {
      assert.equal(parseIngredientLine(word + ' eggs').quantity, i + 1, word);
    });
  });

  it('keeps number words in product names, even after an explicit quantity', () => {
    for (const item of ['five spice powder', 'four cheese blend', 'Five Spice Powder']) {
      const plain = parseIngredientLine(item);
      assert.equal(plain.quantity, null, item);
      assert.equal(plain.item, item);
      const counted = parseIngredientLine('2 ' + item);
      assert.equal(counted.quantity, 2);
      assert.equal(counted.item, item);
    }
    assert.equal(parseIngredientLine('four cheese slices').quantity, 4);
    assert.equal(parseIngredientLine('five spice jars').quantity, 5);
  });

  it('reads a fraction after an article unless it starts a product name', () => {
    for (const [line, quantity, unit, item] of [
      ['a half cup milk', 0.5, 'cup', 'milk'],
      ['a quarter teaspoon salt', 0.25, 'tsp', 'salt'],
      ['A HALF   cup milk', 0.5, 'cup', 'milk'],
      ['a half and half', 1, '', 'half and half'],
      ['a half-and-half', 1, '', 'half-and-half'],
    ] as const) {
      const parsed = parseIngredientLine(line);
      assert.equal(parsed.quantity, quantity, line);
      assert.equal(parsed.unit, unit, line);
      assert.equal(parsed.item, item, line);
    }
  });

  it('leaves ingredient names intact when they start with or contain a quantity word', () => {
    const items = ['half and half', 'Half & Half', 'half-and-half', 'five-spice powder', 'anise', 'quartered tomatoes'];
    for (const item of items) {
      const parsed = parseIngredientLine(item);
      assert.equal(parsed.quantity, null, item);
      assert.equal(parsed.item, item);
    }
    assert.equal(parseIngredientLine('half and half').aisle, 'Dairy & Eggs');
    assert.equal(parseIngredientLine('1 cup half and half').item, 'half and half');
  });

  it('parses Unicode fractions and mixed Unicode numbers', () => {
    const half = parseIngredientLine('½ cup milk');
    assert.equal(half.quantity, 0.5);
    assert.equal(half.unit, 'cup');
    assert.equal(half.aisle, 'Dairy & Eggs');

    const mixed = parseIngredientLine('1½ cups flour');
    assert.equal(mixed.quantity, 1.5);
    assert.equal(mixed.unit, 'cup');
    assert.equal(mixed.aisle, 'Pantry & Dry Goods');
  });

  it('parses ASCII fractions and mixed numbers', () => {
    const parsed = parseIngredientLine('1 1/2 lbs ground beef');
    assert.equal(parsed.quantity, 1.5);
    assert.equal(parsed.unit, 'lb');
    assert.equal(parsed.item, 'ground beef');
    assert.equal(parsed.aisle, 'Meat & Seafood');
  });

  it('averages numeric and decimal ranges and strips bullets/parentheticals', () => {
    const parsed = parseIngredientLine('- 2-4 cloves garlic (fresh), finely minced');
    assert.equal(parsed.quantity, 3);
    assert.equal(parsed.unit, 'clove');
    assert.equal(parsed.item, 'garlic');
    assert.equal(parsed.aisle, 'Produce');

    const decimalRange = parseIngredientLine('1.5-2.5 cups broth');
    assert.equal(decimalRange.quantity, 2);
    assert.equal(decimalRange.unit, 'cup');
    assert.equal(decimalRange.item, 'broth');
  });

  it('handles items without quantity or unit', () => {
    const parsed = parseIngredientLine('Salt to taste');
    assert.equal(parsed.quantity, null);
    assert.equal(parsed.unit, '');
    assert.equal(parsed.item, 'Salt');
    assert.equal(parsed.aisle, 'Spices & Condiments');
  });

  it('handles empty lines cleanly', () => {
    const parsed = parseIngredientLine('   ');
    assert.deepEqual(parsed, {
      raw: '',
      quantity: null,
      unit: '',
      item: '',
      aisle: 'Household & Other',
    });
  });
});

describe('classifyAisle & normalizeItemKey', () => {
  it('classifies unknown items as Household & Other', () => {
    assert.equal(classifyAisle('paper towels'), 'Household & Other');
  });

  it('normalizes singular/plural forms', () => {
    assert.equal(normalizeItemKey('Tomatoes', 'can'), normalizeItemKey('tomato', 'can'));
    assert.equal(normalizeItemKey('Berries', 'cup'), normalizeItemKey('berry', 'cup'));
  });
});

describe('mergeIngredients', () => {
  it('scales, merges duplicates across recipes, and sorts by aisle', () => {
    const merged = mergeIngredients([
      { ingredient: parseIngredientLine('1 cup milk'), multiplier: 2, sourceTitle: 'Pancakes' },
      { ingredient: parseIngredientLine('0.5 cup milk'), sourceTitle: 'Omelette' },
      { ingredient: parseIngredientLine('2 yellow onions, diced'), sourceTitle: 'Tacos' },
      { ingredient: parseIngredientLine('1 yellow onion'), sourceTitle: 'Soup' },
    ]);

    assert.equal(merged.length, 2);
    assert.equal(merged[0].aisle, 'Dairy & Eggs');
    assert.equal(merged[0].quantity, 2.5);
    assert.deepEqual(merged[0].sources, ['Pancakes', 'Omelette']);

    assert.equal(merged[1].aisle, 'Produce');
    assert.equal(merged[1].quantity, 3);
    assert.deepEqual(merged[1].sources, ['Tacos', 'Soup']);
  });
});

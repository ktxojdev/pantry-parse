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

  it('supports custom aisle keyword overrides with priority over built-in keywords', () => {
    const custom = {
      tahini: 'Pantry & Dry Goods' as const,
      'Miso Paste': 'Spices & Condiments' as const,
      tomato: 'Pantry & Dry Goods' as const,
      '   ': 'Frozen' as const,
    };

    assert.equal(classifyAisle('roasted tahini', custom), 'Pantry & Dry Goods');
    assert.equal(classifyAisle('white miso paste', custom), 'Spices & Condiments');
    // Overrides built-in Produce match for "tomato"
    assert.equal(classifyAisle('sun-dried tomato', custom), 'Pantry & Dry Goods');
    // Falls back to built-in keywords when no custom override matches
    assert.equal(classifyAisle('fresh spinach', custom), 'Produce');
    // Ignores whitespace-only custom keys and falls back to default
    assert.equal(classifyAisle('paper towels', custom), 'Household & Other');
  });

  it('forwards custom aisle keyword overrides from parseIngredientLine', () => {
    const parsed = parseIngredientLine('2 tbsp white miso paste', {
      'miso paste': 'Spices & Condiments',
    });
    assert.equal(parsed.quantity, 2);
    assert.equal(parsed.unit, 'tbsp');
    assert.equal(parsed.item, 'white miso paste');
    assert.equal(parsed.aisle, 'Spices & Condiments');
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

import { describe, expect, it } from 'vitest';
import { buildGroceryList, scaleQuantity } from './groceryQuantities';

describe('grocery quantities', () => {
  it('should scale decimals, fractions, mixed numbers and ranges', () => {
    expect(scaleQuantity('0.75', 2)).toBe('1 1/2');
    expect(scaleQuantity('1½', 0.5)).toBe('3/4');
    expect(scaleQuantity('1-1/2', 2)).toBe('3');
    expect(scaleQuantity('1 1/3', 3)).toBe('4');
    expect(scaleQuantity('1/2 to 1', 3)).toBe('1 1/2–3');
    expect(scaleQuantity('to taste', 2)).toBe('to taste');
    expect(scaleQuantity(null, 2)).toBeNull();
  });

  it('should combine matching units and keep different units and free-text quantities visible', () => {
    const recipes = [
      {
        recipe: {
          id: 'r1', title: 'Soup', ingredients: [
            { name: 'Tomatoes', quantity: '1 1/2', unit: 'cups', note: 'chopped' },
            { name: 'Tomatoes', quantity: '2', unit: 'kg' },
            { name: 'Tomatoes', quantity: 'to taste' },
          ],
        },
        batches: 2,
      },
      {
        recipe: {
          id: 'r2', title: 'Stew', ingredients: [
            { name: 'tomato', quantity: '1/2–1', unit: 'cup' },
          ],
        },
        batches: 0.5,
      },
    ];
    expect(buildGroceryList(recipes)).toEqual([
      expect.objectContaining({ quantity: '3 1/4–3 1/2', unit: 'cups', notes: ['chopped'] }),
      expect.objectContaining({ quantity: '4', unit: 'kg' }),
      expect.objectContaining({ quantity: 'to taste', notes: ['Soup (2× recipe)'] }),
    ]);
  });

  it('should distinguish tablespoon and teaspoon shorthand', () => {
    const [tablespoons, teaspoons] = buildGroceryList([{
      recipe: {
        id: 'r1', title: 'Bread', ingredients: [
          { name: 'salt', quantity: '1', unit: 'T.' },
          { name: 'salt', quantity: '1', unit: 'tablespoon' },
          { name: 'salt', quantity: '1', unit: 't.' },
        ],
      },
      batches: 1,
    }]);
    expect(tablespoons).toMatchObject({ quantity: '2', unit: 'T.' });
    expect(teaspoons).toMatchObject({ quantity: '1', unit: 't.' });
  });
});

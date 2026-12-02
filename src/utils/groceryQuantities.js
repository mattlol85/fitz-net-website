import { normalizeIngredient } from './ingredientNormalizer';

export function validBatches(value) {
  const batches = Number(value);
  return Number.isFinite(batches) && batches > 0 && batches <= Number.MAX_SAFE_INTEGER;
}

const vulgarFractions = Object.fromEntries([
  ['¼', '1/4'], ['½', '1/2'], ['¾', '3/4'], ['⅐', '1/7'], ['⅑', '1/9'], ['⅒', '1/10'],
  ['⅓', '1/3'], ['⅔', '2/3'], ['⅕', '1/5'], ['⅖', '2/5'], ['⅗', '3/5'], ['⅘', '4/5'],
  ['⅙', '1/6'], ['⅚', '5/6'], ['⅛', '1/8'], ['⅜', '3/8'], ['⅝', '5/8'], ['⅞', '7/8'],
]);

function parseAmount(text) {
  const value = text.replace(/[¼½¾⅐-⅞]/g, (fraction) => ` ${vulgarFractions[fraction] || fraction}`)
    .replaceAll('⁄', '/').trim();
  const fraction = value.match(/^(?:(\d+)\s+)?(\d+)\s*\/\s*([1-9]\d*)$/);
  if (fraction) return Number(fraction[1] || 0) + Number(fraction[2]) / Number(fraction[3]);
  if (/^(?:\d+(?:\.\d+)?|\.\d+)$/.test(value)) return Number(value);
  return null;
}

function parseQuantity(text) {
  const mixed = text.trim().match(/^(\d+)-(\d+\s*\/\s*[1-9]\d*)$/);
  const parts = mixed && parseAmount(mixed[2]) < 1
    ? [`${mixed[1]} ${mixed[2]}`]
    : text.split(/\s*(?:[-–—]|\bto\b)\s*/i);
  if (parts.length > 2) return null;
  const amounts = parts.map(parseAmount);
  if (!amounts.every(Number.isFinite)) return null;
  const [low, high = low] = amounts;
  return low <= high ? [low, high] : null;
}

function formatAmount(amount) {
  const whole = Math.floor(amount);
  const remainder = amount - whole;
  if (remainder === 0) return String(whole);
  for (const denominator of [2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 16, 32]) {
    const numerator = Math.round(remainder * denominator);
    if (numerator > 0 && numerator < denominator && Math.abs(remainder - numerator / denominator) < 1e-12) {
      return `${whole ? `${whole} ` : ''}${numerator}/${denominator}`;
    }
  }
  return String(Number(amount.toPrecision(12)));
}

function formatQuantity([low, high]) {
  return low === high ? formatAmount(low) : `${formatAmount(low)}–${formatAmount(high)}`;
}

export function scaleQuantity(quantity, batches) {
  if (!quantity || batches === 1) return quantity;
  const amounts = parseQuantity(quantity);
  return amounts ? formatQuantity(amounts.map((amount) => amount * batches)) : quantity;
}

const unitGroups = [
  ['tsp', 'teaspoon', 'teaspoons', 'tsps', 't'],
  ['tbsp', 'tablespoon', 'tablespoons', 'tbsps', 'tbs', 'T'],
  ['cup', 'cups'], ['g', 'gram', 'grams'], ['kg', 'kilogram', 'kilograms'],
  ['ml', 'milliliter', 'milliliters', 'millilitre', 'millilitres'],
  ['l', 'liter', 'liters', 'litre', 'litres'], ['oz', 'ounce', 'ounces'],
  ['lb', 'lbs', 'pound', 'pounds'], ['clove', 'cloves'], ['pinch', 'pinches'],
  ['can', 'cans'], ['bunch', 'bunches'], ['sprig', 'sprigs'],
];
const units = new Map(unitGroups.flatMap((group) => group.map((alias) => [alias, group[0]])));

export function buildGroceryList(plannedRecipes) {
  const items = new Map();
  for (const { recipe, batches } of plannedRecipes) {
    recipe.ingredients.forEach(({ name, unit, quantity, note }, index) => {
      const spelling = (unit || '').trim().replace(/\.$/, '');
      const normalizedUnit = spelling.toLowerCase();
      const unitKey = units.get(spelling) ?? units.get(normalizedUnit) ?? normalizedUnit;
      const amounts = quantity ? parseQuantity(quantity) : null;
      // Keep unknown amounts separate and show their original wording with recipe context.
      const key = amounts
        ? JSON.stringify([normalizeIngredient(name), unitKey])
        : JSON.stringify([recipe.id, index]);
      const item = items.get(key) || {
        key, name, unit, quantity, totals: amounts ? [0, 0] : null, notes: new Set(),
      };
      if (amounts) {
        item.totals[0] += amounts[0] * batches;
        item.totals[1] += amounts[1] * batches;
      } else {
        item.notes.add(`${recipe.title} (${batches}× recipe)`);
      }
      if (note) item.notes.add(note);
      items.set(key, item);
    });
  }
  return [...items.values()]
    .map(({ totals, notes, ...item }) => ({
      ...item,
      quantity: totals ? formatQuantity(totals) : item.quantity,
      notes: [...notes],
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

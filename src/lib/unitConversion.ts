// Showing amounts in another unit system, without changing the recipe: volumes in cups to ml and back, ounces and
// pounds to grams and back, and a cup of a dry food a metric cook would weigh (flour, sugar, lentils) to grams
// (`gramsPerCup`). Spoons are the same everywhere, so they are not touched. Pure, so it is tested with `npm test`.

import { gramsPerCup } from './cupWeights';

/** "written": as in the recipe; "metric": g, kg, ml, l; "us": oz, lb, cups (and spoons for small volumes). */
export type UnitSystem = 'written' | 'metric' | 'us';

export const unitSystems: UnitSystem[] = ['written', 'metric', 'us'];

const gramsPer: Record<string, number> = { g: 1, kg: 1000, oz: 28.349523125, lb: 453.59237 };
const millilitresPer: Record<string, number> = { ml: 1, l: 1000, cup: 236.5882365 };
const tablespoon = 14.78676478125;
const teaspoon = tablespoon / 3;

/**
 * Rounded the way a person measures: to the quarter below ten, to a whole number from ten, and to five from fifty for
 * grams and millilitres. Never to nothing, so a little stays a quarter.
 */
export function roundAmount(amount: number, unit: string): number {
  if (amount >= 50 && (unit === 'g' || unit === 'ml')) return Math.round(amount / 5) * 5;
  if (amount >= 10) return Math.round(amount);
  return Math.max(0.25, Math.round(amount * 4) / 4);
}

/**
 * The amount in the other system, rounded, or null when there is nothing to convert: the unit is already the
 * system's, isn't a weight or volume we convert, or the view is "as written". `name` is the ingredient's, so cups of a
 * dry food become grams in the metric view ("1 cup lentils": 190 g) rather than ml.
 */
export function convertAmount(amount: number, unit: string, system: UnitSystem, name = ''): { amount: number; unit: string } | null {
  if (system === 'written') return null;
  const grams = gramsPer[unit] !== undefined ? amount * gramsPer[unit] : null;
  const millilitres = millilitresPer[unit] !== undefined ? amount * millilitresPer[unit] : null;

  if (system === 'metric') {
    if (unit === 'oz' || unit === 'lb') return grams! >= 1000 ? rounded(grams! / 1000, 'kg') : rounded(grams!, 'g');
    const perCup = unit === 'cup' ? gramsPerCup(name) : null;
    if (perCup !== null) return amount * perCup >= 1000 ? rounded((amount * perCup) / 1000, 'kg') : rounded(amount * perCup, 'g');
    if (unit === 'cup') return millilitres! >= 1000 ? rounded(millilitres! / 1000, 'l') : rounded(millilitres!, 'ml');
    return null;
  }
  if (unit === 'g' || unit === 'kg') return grams! >= gramsPer.lb ? rounded(grams! / gramsPer.lb, 'lb') : rounded(grams! / gramsPer.oz, 'oz');
  if (unit === 'ml' || unit === 'l') {
    // A quarter cup and more in cups; less in spoons, as a US recipe would write it
    if (millilitres! >= millilitresPer.cup / 4) return rounded(millilitres! / millilitresPer.cup, 'cup');
    if (millilitres! >= tablespoon) return rounded(millilitres! / tablespoon, 'tbsp');
    return rounded(millilitres! / teaspoon, 'tsp');
  }
  return null;
}

function rounded(amount: number, unit: string) {
  return { amount: roundAmount(amount, unit), unit };
}

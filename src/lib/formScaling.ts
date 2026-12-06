// Scaling the amounts in the recipe form, only when asked ("Written for 8 · Scale amounts"). Pure, and tested.
//
// Scaling always starts from the amounts as written, never from a rounded result: going 8 → 2 → 8 gives back exactly
// what was there. An amount changed by hand after scaling counts as written for the servings it was changed at, and
// Undo leaves it as it is.
import type { Ingredient, StepIngredient } from '@/types/recipe';

import { roundAmount } from './unitConversion';

type StepLike = { key: string; ingredients?: StepIngredient[] };

/** What the last scaling did, so the next one, or Undo, can start from the amounts as written. */
export type Scaling = {
  /** The servings the amounts were written for */
  from: number;
  /** The servings they are scaled to now */
  to: number;
  /** By ingredient id, and by "step key:ingredient id" for the part a step uses: as written, and as scaled */
  written: Record<string, number>;
  scaled: Record<string, number>;
};

/** Whether there is anything to scale: an ingredient with an amount. */
export function hasAmounts(ingredients: Pick<Ingredient, 'amount'>[]): boolean {
  return ingredients.some((item) => item.amount !== null);
}

/**
 * The ingredients and steps with their amounts for `to` servings instead of `from` (the servings the amounts are for
 * now). `previous` is the scaling before, if any: amounts still as it left them are scaled again from as written.
 */
export function scaleAmounts<S extends StepLike>(
  ingredients: Ingredient[],
  steps: S[],
  from: number,
  to: number,
  previous: Scaling | null,
): { ingredients: Ingredient[]; steps: S[]; scaling: Scaling } {
  const base = previous?.from ?? from;
  const written: Record<string, number> = {};
  const scaled: Record<string, number> = {};
  const units = new Map(ingredients.map((item) => [item.id, item.unit]));

  function scale(key: string, amount: number, unit: string): number {
    const untouched = previous && previous.scaled[key] === amount && previous.written[key] !== undefined;
    const original = untouched ? previous.written[key] : amount;
    const factor = to / (untouched ? base : from);
    const result = factor === 1 ? original : roundAmount(original * factor, unit);
    // An amount changed by hand isn't taken back by Undo, and is scaled from its own servings next time too
    if (untouched || !previous) written[key] = original;
    scaled[key] = result;
    return result;
  }

  return {
    ingredients: ingredients.map((item) =>
      item.amount === null
        ? item
        : {
            ...item,
            amount: scale(item.id, item.amount, item.unit),
            ...(item.amountMax !== undefined ? { amountMax: scale(`${item.id}:max`, item.amountMax, item.unit) } : {}),
          },
    ),
    steps: steps.map((step) =>
      step.ingredients?.some((link) => typeof link.amount === 'number')
        ? {
            ...step,
            ingredients: step.ingredients.map((link) =>
              typeof link.amount === 'number' ? { ...link, amount: scale(`${step.key}:${link.ingredientId}`, link.amount, units.get(link.ingredientId) ?? '') } : link,
            ),
          }
        : step,
    ),
    scaling: { from: base, to, written, scaled },
  };
}

/** Undo: the amounts as written again, except those changed by hand since. */
export function unscaleAmounts<S extends StepLike>(ingredients: Ingredient[], steps: S[], scaling: Scaling): { ingredients: Ingredient[]; steps: S[] } {
  const back = (key: string, amount: number) => (scaling.scaled[key] === amount && scaling.written[key] !== undefined ? scaling.written[key] : amount);
  return {
    ingredients: ingredients.map((item) =>
      item.amount === null
        ? item
        : {
            ...item,
            amount: back(item.id, item.amount),
            ...(item.amountMax !== undefined ? { amountMax: back(`${item.id}:max`, item.amountMax) } : {}),
          },
    ),
    steps: steps.map((step) =>
      step.ingredients?.some((link) => typeof link.amount === 'number')
        ? {
            ...step,
            ingredients: step.ingredients.map((link) =>
              typeof link.amount === 'number' ? { ...link, amount: back(`${step.key}:${link.ingredientId}`, link.amount) } : link,
            ),
          }
        : step,
    ),
  };
}

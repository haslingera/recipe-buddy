// Ingredients listed twice, as one: for the shopping list that sharing the ingredients makes. Pure, and tested.
import type { Ingredient } from '@/types/recipe';

type Line = Pick<Ingredient, 'amount' | 'amountMax' | 'unit' | 'name'>;

/** The ingredients with those of the same name and unit as one, their amounts added up; both need an amount or neither, and a range is never added up. */
export function combined(ingredients: Line[]): Line[] {
  const lines: Line[] = [];
  for (const ingredient of ingredients) {
    const name = ingredient.name.trim().toLocaleLowerCase();
    const same = name
      ? lines.find((line) => line.name.trim().toLocaleLowerCase() === name && line.unit === ingredient.unit && (line.amount === null) === (ingredient.amount === null) && line.amountMax === undefined && ingredient.amountMax === undefined)
      : undefined;
    if (same) same.amount = same.amount === null || ingredient.amount === null ? null : same.amount + ingredient.amount;
    else lines.push({ amount: ingredient.amount, ...(ingredient.amountMax !== undefined ? { amountMax: ingredient.amountMax } : {}), unit: ingredient.unit, name: ingredient.name });
  }
  return lines;
}

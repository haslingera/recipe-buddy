// The grocery list as it is shown: things of the same name and unit as one row, their amounts added up. Pure, and tested.
// Its amounts are written by `groceryQuantity` (`src/lib/ingredient.ts`).
import type { GroceryInput, GroceryItem, Ingredient } from '@/types/recipe';

import { combined } from './combinedIngredients';
import { roundAmount } from './unitConversion';

/** One row of the list: every item of the same name and unit, all ticked or none. */
export type GroceryRow = {
  /** Stable while the row's items stay together, for React. */
  key: string;
  name: string;
  /** All amounts added up, or null when the items have none. */
  amount: number | null;
  unit: string;
  ticked: boolean;
  items: GroceryItem[];
  /** The recipes it is for, by title, each once, in the order they were added. */
  recipes: string[];
  /** Who typed it in, by user id, when that was someone else on the list (from sync). */
  addedBy: string[];
};

const nameKey = (name: string) => name.trim().toLocaleLowerCase();

function rowKey(item: Pick<GroceryItem, 'name' | 'unit' | 'amount'>, ticked: boolean) {
  return `${ticked ? 'ticked' : 'open'}|${nameKey(item.name)}|${item.unit}|${item.amount === null ? '-' : '#'}`;
}

/**
 * The rows of the list: still to buy (in the order they were first added, so new things come at the end) and ticked off
 * (the last one ticked first). Items of the same name and unit are one row (both with an amount, or neither, like
 * `combined`), so adding flour twice adds up, and the row ticks as one. One added after the rest was ticked off is a row
 * of its own until it is ticked too.
 */
export function groceryRows(items: GroceryItem[], userId: string | null = null): { open: GroceryRow[]; ticked: GroceryRow[] } {
  const rows = new Map<string, GroceryRow>();
  const sorted = [...items].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  for (const item of sorted) {
    const ticked = item.tickedAt !== null;
    const key = rowKey(item, ticked);
    let row = rows.get(key);
    if (!row) {
      row = { key, name: item.name.trim(), amount: item.amount, unit: item.unit, ticked, items: [], recipes: [], addedBy: [] };
      rows.set(key, row);
    } else if (row.amount !== null && item.amount !== null) {
      row.amount += item.amount;
    }
    row.items.push(item);
    if (item.recipeTitle) {
      if (!row.recipes.includes(item.recipeTitle)) row.recipes.push(item.recipeTitle);
    } else if (item.addedBy && item.addedBy !== userId && !row.addedBy.includes(item.addedBy)) {
      row.addedBy.push(item.addedBy);
    }
  }
  const all = [...rows.values()];
  const lastTicked = (row: GroceryRow) => row.items.reduce((last, item) => (item.tickedAt! > last ? item.tickedAt! : last), '');
  return {
    open: all.filter((row) => !row.ticked),
    ticked: all.filter((row) => row.ticked).sort((a, b) => lastTicked(b).localeCompare(lastTicked(a))),
  };
}

/** A line to put on the list from a recipe: its ingredient (those listed twice as one) for the servings shown. */
export type RecipeGrocery = GroceryInput & { key: string };

/** The recipe's ingredients as things to buy, for `factor` times its servings. Ingredients without a name are left out. */
export function recipeGroceries(
  recipe: { id: string; title: string; ingredients: Pick<Ingredient, 'amount' | 'unit' | 'name'>[] },
  factor = 1,
): RecipeGrocery[] {
  return combined(recipe.ingredients)
    .filter((line) => line.name.trim())
    .map((line, index) => ({
      key: `${index}|${nameKey(line.name)}`,
      name: line.name.trim(),
      // Rounded the way a person measures, like `scaleAmount`
      amount: line.amount === null || factor === 1 ? line.amount : roundAmount(line.amount * factor, line.unit),
      unit: line.unit,
      recipeId: recipe.id,
      recipeTitle: recipe.title.trim() || null,
    }));
}

/** Whether something of that name is on the list still to buy (in any amount or unit), so the sheet leaves it unticked. */
export function onList(name: string, items: GroceryItem[]): boolean {
  const key = nameKey(name);
  return items.some((item) => item.tickedAt === null && nameKey(item.name) === key);
}

/** Things bought before, kept on the device for the suggestions: the last one first. */
export type BoughtBefore = { name: string; unit: string }[];

const historySize = 60;

/** The history with these things in front (each name once, the newest spelling and unit kept). */
export function rememberBought(history: BoughtBefore, items: Pick<GroceryItem, 'name' | 'unit'>[]): BoughtBefore {
  const next = [...history];
  for (const item of items) {
    const name = item.name.trim();
    if (!name) continue;
    const at = next.findIndex((entry) => nameKey(entry.name) === nameKey(name));
    if (at >= 0) next.splice(at, 1);
    next.unshift({ name, unit: item.unit });
  }
  return next.slice(0, historySize);
}

/**
 * Suggestions for what is being typed: things bought before whose name starts with it, then those with a word that
 * does, then the rest that contain it (all of them, the last bought first, while nothing is typed). What is on the list
 * still to buy is left out.
 */
export function boughtBeforeFor(history: BoughtBefore, typed: string, items: GroceryItem[], limit = 8): BoughtBefore {
  const text = nameKey(typed);
  const candidates = history.filter((entry) => !onList(entry.name, items));
  if (!text) return candidates.slice(0, limit);
  const rank = (name: string) => {
    const key = nameKey(name);
    if (key === text) return -1;
    if (key.startsWith(text)) return 0;
    if (key.split(/[\s-]+/).some((word) => word.startsWith(text))) return 1;
    return key.includes(text) ? 2 : -1;
  };
  return candidates
    .map((entry, index) => ({ entry, index, rank: rank(entry.name) }))
    .filter((candidate) => candidate.rank >= 0)
    .sort((a, b) => a.rank - b.rank || a.index - b.index)
    .slice(0, limit)
    .map((candidate) => candidate.entry);
}

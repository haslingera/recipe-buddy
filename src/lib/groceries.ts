// The grocery list as it is shown: things of the same name and unit as one row, their amounts added up. Pure, and tested.
// Its amounts are written by `groceryQuantity` (`src/lib/ingredient.ts`).
import type { GroceryInput, GroceryItem, Ingredient } from '@/types/recipe';

import { combined } from './combinedIngredients';
import { shortIngredientName } from './ingredientName';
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

/** Items added together (a recipe's ingredients) are a millisecond apart: closer than this, they are one addition. */
const sameAddition = 100;

/**
 * The rows still to buy, the last added on top, where they are seen while adding (the panel for adding covers the end
 * of the list). A row is as new as its newest item, so adding to it brings it up. The rows of one addition keep their
 * order among themselves, so a recipe's ingredients read as in the recipe.
 */
function newestFirst(rows: GroceryRow[]): GroceryRow[] {
  return additions(rows).reverse().flat();
}

/**
 * The same rows the other way round, the last added at the end, for a list that grows from the bottom of a phone's
 * screen: the rows of one addition still keep their order among themselves.
 */
export function newestLast(rows: GroceryRow[]): GroceryRow[] {
  return additions(rows).flat();
}

/** The rows by addition, the oldest first: rows added within a moment of each other are one addition, in their order. */
function additions(rows: GroceryRow[]): GroceryRow[][] {
  const newest = (row: GroceryRow) => Math.max(...row.items.map((item) => Date.parse(item.createdAt)));
  const sorted = [...rows].sort((a, b) => newest(a) - newest(b));
  const groups: GroceryRow[][] = [];
  let last = -Infinity;
  for (const row of sorted) {
    const time = newest(row);
    if (time - last >= sameAddition || !groups.length) groups.push([]);
    groups[groups.length - 1].push(row);
    last = time;
  }
  return groups;
}

/**
 * The rows of the list: still to buy (the last added on top, see `newestFirst`) and ticked off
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
    open: newestFirst(all.filter((row) => !row.ticked)),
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
  // Only what to buy: "flat-leaf parsley, finely chopped (for garnish)" goes on the list as "flat-leaf parsley", and
  // the same thing prepared two ways is one line
  return combined(recipe.ingredients.map((ingredient) => ({ ...ingredient, name: shortIngredientName(ingredient.name) })))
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

/** Things bought before, kept on the device for the suggestions: the last one first, with the amount last bought. */
export type BoughtBefore = { name: string; unit: string; amount?: number | null }[];

// Everything added by hand stays a suggestion, until it is forgotten (`forgetBought`)
const historySize = 300;

/** The history with these things in front (each name once, the newest spelling and unit kept). */
export function rememberBought(
  history: BoughtBefore,
  items: (Pick<GroceryItem, 'name' | 'unit'> & { amount?: number | null })[],
): BoughtBefore {
  const next = [...history];
  for (const item of items) {
    const name = item.name.trim();
    if (!name) continue;
    const at = next.findIndex((entry) => nameKey(entry.name) === nameKey(name));
    if (at >= 0) next.splice(at, 1);
    next.unshift({ name, unit: item.unit, amount: item.amount ?? null });
  }
  return next.slice(0, historySize);
}

/** The history without this name (holding its suggestion forgets it). */
export function forgetBought(history: BoughtBefore, name: string): BoughtBefore {
  return history.filter((entry) => nameKey(entry.name) !== nameKey(name));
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

/** A suggestion while adding to the list: from the history (with what was bought last time) or the dictionary. */
export type GrocerySuggestion = {
  name: string;
  unit: string;
  amount: number | null;
  source: 'history' | 'dictionary';
  /** Where the typed text is in the name, to show it in bold; null while nothing is typed. */
  match: [start: number, end: number] | null;
  /** Still to buy on the list: shown as chosen, and tapping it takes it off again. */
  onList: boolean;
};

// Without case or accents, so "apfel" finds "Äpfel"
const loose = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase().trim();

/**
 * Suggestions for what is being typed. Nothing typed: what was bought before, the last first, then staples (so the
 * row is never empty before typing). Typing: things bought
 * before, then the dictionary's (`groceryDictionary`, in the app's language), each kind with the names that start with
 * it first and then those with a word that does. A name is suggested once, and what is on the list still to buy is
 * marked (`onList`).
 */
export function grocerySuggestions(
  history: BoughtBefore,
  /** The dictionary's names, each with its other names (`dictionaryIn`): typing one suggests the name. */
  dictionary: (string | { name: string; also: string[] })[],
  typed: string,
  items: GroceryItem[],
  staples: string[] = [],
  limit = 8,
): GrocerySuggestion[] {
  const text = loose(typed);
  const seen = new Set<string>();
  const fresh = (name: string) => {
    const key = loose(name);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  };
  const marked = (entry: Omit<GrocerySuggestion, 'onList'>): GrocerySuggestion => ({ ...entry, onList: onList(entry.name, items) });
  if (!text) {
    const bought: Omit<GrocerySuggestion, 'onList'>[] = history
      .filter((entry) => fresh(entry.name))
      .map((entry) => ({ name: entry.name, unit: entry.unit, amount: entry.amount ?? null, source: 'history', match: null }));
    const common: Omit<GrocerySuggestion, 'onList'>[] = staples
      .filter((name) => fresh(name))
      .map((name) => ({ name, unit: '', amount: null, source: 'dictionary', match: null }));
    // What is on the list already is in view above: with nothing typed only what isn't (like Bring!'s recently used)
    return [...bought, ...common]
      .filter((entry) => !onList(entry.name, items))
      .slice(0, limit)
      .map(marked);
  }
  const rank = (name: string) => {
    const key = loose(name);
    if (key.startsWith(text)) return 0;
    return key.split(/[\s-]+/).some((word) => word.startsWith(text)) ? 1 : -1;
  };
  const ranked = <T extends { name: string }>(list: T[]) =>
    list
      .map((entry, index) => ({ entry, index, rank: rank(entry.name) }))
      .filter((candidate) => candidate.rank >= 0)
      .sort((a, b) => a.rank - b.rank || a.index - b.index)
      .map((candidate) => candidate.entry);
  // The bold part: where the typed text is in the name, if it can be found as typed (accents aside, the lengths agree)
  const matchIn = (name: string): GrocerySuggestion['match'] => {
    const at = name.toLocaleLowerCase().indexOf(typed.trim().toLocaleLowerCase());
    return at >= 0 ? [at, at + typed.trim().length] : null;
  };
  const fromHistory: Omit<GrocerySuggestion, 'onList'>[] = ranked(history)
    .filter((entry) => fresh(entry.name))
    .map((entry) => ({ name: entry.name, unit: entry.unit, amount: entry.amount ?? null, source: 'history', match: matchIn(entry.name) }));
  // An entry ranks by the best of its names; it is suggested under its own
  const words = dictionary.map((word) => (typeof word === 'string' ? { name: word, also: [] } : word));
  const fromDictionary: Omit<GrocerySuggestion, 'onList'>[] = words
    .map((entry, index) => {
      const fits = [entry.name, ...entry.also].map(rank).filter((value) => value >= 0);
      return { entry, index, rank: fits.length ? Math.min(...fits) : -1 };
    })
    .filter((candidate) => candidate.rank >= 0)
    .sort((a, b) => a.rank - b.rank || a.index - b.index)
    .map((candidate) => candidate.entry)
    .filter((entry) => fresh(entry.name))
    .map((entry) => ({ name: entry.name, unit: '', amount: null, source: 'dictionary', match: matchIn(entry.name) }));
  // Exactly what was typed comes first (green when it is on the list already), so it shows before Return whether it is
  const all = [...fromHistory, ...fromDictionary];
  const exact = all.findIndex((entry) => loose(entry.name) === text);
  if (exact > 0) all.unshift(...all.splice(exact, 1));
  return all.slice(0, limit).map(marked);
}

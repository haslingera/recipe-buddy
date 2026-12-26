// The grocery list as it is shown: things of the same name and unit as one row, their amounts added up. Pure, and tested.
// Its amounts are written by `groceryQuantity` (`src/lib/ingredient.ts`).
import type { GroceryInput, GroceryItem, GroceryPlace, Ingredient } from '@/types/recipe';

import { combined } from './combinedIngredients';
import { shortIngredientName } from './ingredientName';
import { convertNameUnits } from './nameUnits';
import { convertAmount, roundAmount, type UnitSystem } from './unitConversion';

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
  /**
   * A ticked row only: what else of the same name was ticked off before it, hidden (salt twice among the recently
   * ticked off shows once, as the last one ticked). Removed with the row, and as it is unticked (back on the list,
   * they are no longer needed).
   */
  duplicates?: GroceryItem[];
};

const nameKey = (name: string) => name.trim().toLocaleLowerCase();

// A recipe's ingredients of one name share a row, so amounts add up (500 g flour for one recipe and 200 g for another
// are 700 g). What is written by hand is always a line of its own, amount or not: writing "Milk" or "200 g flour" again
// puts a second one on the list, as on paper
function rowKey(item: Pick<GroceryItem, 'id' | 'name' | 'unit' | 'amount' | 'recipeId'>, ticked: boolean) {
  const own = !item.recipeId ? `|${item.id}` : '';
  return `${ticked ? 'ticked' : 'open'}|${nameKey(item.name)}|${item.unit}|${item.amount === null ? '-' : '#'}${own}`;
}

/** Where an item is in the list: its position, or when it was added for one stored before there were positions. */
export const itemPosition = (item: Pick<GroceryItem, 'position' | 'createdAt'>) => item.position || item.createdAt;

/** Where a row is in the list: as far down as its last item (a recipe's flour added again moves its row to the end). */
export const rowPosition = (row: Pick<GroceryRow, 'items'>) =>
  row.items.reduce((last, item) => (itemPosition(item) > last ? itemPosition(item) : last), '');

/** Plain text order, character by character (positions are compared so, never by language). */
const byText = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
// The characters a position is made of, from '!' (the least, never the last of a position, so there is always room
// before one) to '~'. Dates as text are made of them too
const least = 33;
const most = 126;
const digit = (text: string | undefined) => (text === undefined ? 0 : text.charCodeAt(0) - least);
const char = (value: number) => String.fromCharCode(value + least);

/**
 * A position that sorts strictly between `above` and `below` as plain text, for an item written between two rows, so
 * no other item has to move. Without `below` it is after `above`. Positions are dates as text (`createdAt`) for items
 * added at the end, so these grow by a character or two only where something is written in between. (The midpoint of
 * fractional indexing, with the characters as its digits.)
 */
export function positionBetween(above: string, below: string | null): string {
  if (below !== null) {
    // What both begin with stays; a missing character of `above` counts as the least
    let same = 0;
    while (same < below.length && (above[same] ?? char(0)) === below[same]) same++;
    if (same > 0) return below.slice(0, same) + positionBetween(above.slice(same), below.slice(same));
  }
  const low = digit(above[0]);
  const high = below !== null ? digit(below[0]) : most - least + 1;
  if (high - low > 1) return char(Math.round((low + high) / 2));
  // Neighbours: the first character of a longer `below` is already between; otherwise go on after this one of `above`
  if (below !== null && below.length > 1) return below.slice(0, 1);
  return char(low) + positionBetween(above.slice(1), null);
}

/**
 * When `count` items added together at `start` (ms) were added and where they go: a millisecond apart, so the list
 * keeps their order, at the end (their position is when they were added) or one after another between two rows.
 */
export function addedTimes(count: number, start: number, place?: GroceryPlace) {
  let above = place?.after ?? null;
  return Array.from({ length: count }, (_, index) => {
    const createdAt = new Date(start + index).toISOString();
    // Under the last row there is nothing between: the end, as for an item added there
    const position = above !== null && place?.before ? positionBetween(above, place.before) : createdAt;
    above = position;
    return { createdAt, position };
  });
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

/** The rows by addition, in their place on the list: rows added within a moment of each other are one addition, in their order. */
function additions(rows: GroceryRow[]): GroceryRow[][] {
  // In their place on the list; rows next to each other there and added within a moment are one addition
  const newest = (row: GroceryRow) => Math.max(...row.items.map((item) => Date.parse(item.createdAt)));
  const sorted = [...rows].sort((a, b) => byText(rowPosition(a), rowPosition(b)));
  const groups: GroceryRow[][] = [];
  let last = -Infinity;
  for (const row of sorted) {
    const time = newest(row);
    if (Math.abs(time - last) >= sameAddition || !groups.length) groups.push([]);
    groups[groups.length - 1].push(row);
    last = time;
  }
  return groups;
}

/** How long something ticked off stays among the recently ticked off, and how many of them are kept at most. */
export const recentTicked = { days: 7, most: 30 };

/**
 * What ticked off has been there long enough to go by itself: ticked more than `recentTicked.days` ago, past the
 * `recentTicked.most` most recently ticked, or ticked before something else of the same name (shown once anyway, see
 * `GroceryRow.duplicates`). The ids of the items, for the list to remove (for everyone it is shared with).
 */
export function staleTicked(items: GroceryItem[], now: number, keep: Iterable<string> = []): string[] {
  const kept = new Set(keep);
  const ticked = items
    .filter((item) => item.tickedAt && !kept.has(item.id))
    .sort((a, b) => byText(b.tickedAt ?? '', a.tickedAt ?? ''));
  const oldest = now - recentTicked.days * 24 * 60 * 60 * 1000;
  // The row each name was last ticked in: other items of that row are the same row, not a duplicate
  const rowOf = new Map<string, string>();
  let count = 0;
  return ticked
    .filter((item) => {
      const name = nameKey(item.name);
      const key = rowKey(item, true);
      const first = rowOf.get(name);
      if (first === undefined) rowOf.set(name, key);
      else if (first !== key) return true;
      return count++ >= recentTicked.most || Date.parse(item.tickedAt ?? '') < oldest;
    })
    .map((item) => item.id);
}

/** The ticked rows (the last ticked first) with each name once: the last ticked shows, the rest are its `duplicates`. */
function onceEach(rows: GroceryRow[]): GroceryRow[] {
  const byName = new Map<string, GroceryRow>();
  const shown: GroceryRow[] = [];
  for (const row of rows) {
    const first = byName.get(nameKey(row.name));
    if (first) first.duplicates = [...(first.duplicates ?? []), ...row.items, ...(row.duplicates ?? [])];
    else {
      byName.set(nameKey(row.name), row);
      shown.push(row);
    }
  }
  return shown;
}

/**
 * The rows of the list: still to buy (the last added on top, see `newestFirst`) and ticked off
 * (the last one ticked first). A recipe's ingredients of the same name and unit are one row (both with an amount, or
 * neither, like `combined`), so flour for two recipes adds up, and the row ticks as one; what is written by hand is a row
 * of its own. One added after the rest was ticked off is a row
 * of its own until it is ticked too.
 */
export function groceryRows(
  items: GroceryItem[],
  userId: string | null = null,
  options: {
    /** newestLast: the list you write in, the last added at the end, next to the line for adding. */
    order?: 'newestFirst' | 'newestLast';
    /**
     * Items ticked while the list is open (by id): their rows stay where they were, crossed out, among the rows still to
     * buy, so a mis-tap is fixed on the spot. They fold away into the ticked rows once the list is left.
     */
    keepInPlace?: ReadonlySet<string>;
  } = {},
): { open: GroceryRow[]; ticked: GroceryRow[] } {
  const rows = new Map<string, GroceryRow>();
  const sorted = [...items].sort((a, b) => byText(itemPosition(a), itemPosition(b)));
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
  const keep = options.keepInPlace;
  const inPlace = (row: GroceryRow) => !row.ticked || Boolean(keep && row.items.every((item) => keep.has(item.id)));
  const order = options.order === 'newestLast' ? newestLast : newestFirst;
  const open = order(all.filter(inPlace));
  // A row crossed off in place keeps the key it had while still to buy, so it stays the same row (ticking it doesn't
  // take it out and put it back); unless a row still to buy has that name too
  const taken = new Set(open.filter((row) => !row.ticked).map((row) => row.key));
  for (const row of open) {
    const before = row.key.replace(/^ticked\|/, 'open|');
    if (row.ticked && !taken.has(before)) row.key = before;
  }
  return {
    open,
    // Each name once: salt ticked off twice shows as the last one ticked
    ticked: onceEach(all.filter((row) => !inPlace(row)).sort((a, b) => lastTicked(b).localeCompare(lastTicked(a)))),
  };
}

/** A line to put on the list from a recipe: its ingredient (those listed twice as one) for the servings shown. */
export type RecipeGrocery = GroceryInput & { key: string };

/**
 * The recipe's ingredients as things to buy, for `factor` times its servings and in the unit system the recipe page shows
 * (the list then keeps those units; `locale` writes the decimals of sizes inside a name). Ingredients without a name are
 * left out.
 */
export function recipeGroceries(
  recipe: { id: string; title: string; ingredients: Pick<Ingredient, 'amount' | 'unit' | 'name'>[] },
  factor = 1,
  system: UnitSystem = 'written',
  locale = 'en',
): RecipeGrocery[] {
  // Only what to buy: "flat-leaf parsley, finely chopped (for garnish)" goes on the list as "flat-leaf parsley", and
  // the same thing prepared two ways is one line
  return combined(recipe.ingredients.map((ingredient) => ({ ...ingredient, name: shortIngredientName(ingredient.name) })))
    .filter((line) => line.name.trim())
    .map((line, index) => {
      const converted = line.amount === null ? null : convertAmount(line.amount * factor, line.unit, system, line.name);
      return {
        key: `${index}|${nameKey(line.name)}`,
        name: convertNameUnits(line.name.trim(), system, locale),
        // Rounded the way a person measures, like `scaleAmount`
        amount: converted ? converted.amount : line.amount === null || factor === 1 ? line.amount : roundAmount(line.amount * factor, line.unit),
        unit: converted ? converted.unit : line.unit,
        recipeId: recipe.id,
        recipeTitle: recipe.title.trim() || null,
      };
    });
}

/** Whether something of that name is on the list still to buy (in any amount or unit), so the sheet leaves it unticked. */
export function onList(name: string, items: GroceryItem[]): boolean {
  const key = nameKey(name);
  return items.some((item) => item.tickedAt === null && nameKey(item.name) === key);
}

/**
 * Things bought before, kept on the device for the suggestions: the last one first, with the amount last bought and how
 * many times it was added (missing in what was kept before the count: once).
 */
export type BoughtBefore = { name: string; unit: string; amount?: number | null; times?: number }[];

// Everything added by hand stays a suggestion, until it is forgotten (`forgetBought`)
const historySize = 300;

/**
 * The history with these things in front (each name once, the newest spelling and unit kept). `added` counts them as
 * added once more (typed in or picked); without it (ticked off) they only move to the front.
 */
export function rememberBought(
  history: BoughtBefore,
  items: (Pick<GroceryItem, 'name' | 'unit'> & { amount?: number | null })[],
  { added = true }: { added?: boolean } = {},
): BoughtBefore {
  const next = [...history];
  for (const item of items) {
    const name = item.name.trim();
    if (!name) continue;
    const at = next.findIndex((entry) => nameKey(entry.name) === nameKey(name));
    const before = at >= 0 ? (next[at].times ?? 1) : 0;
    if (at >= 0) next.splice(at, 1);
    next.unshift({ name, unit: item.unit, amount: item.amount ?? null, times: Math.max(1, before + (added ? 1 : 0)) });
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
/** A name for comparing: accents, case and spaces around it don't count. */
export const loose = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase().trim();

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
  // An entry ranks by the best of its names, and is suggested under the name that fits what is being typed: "cook"
  // offers Cookies, not Biscuits; "Erdä" Erdäpfel, not Kartoffeln. Its own name wins a tie
  const words = dictionary.map((word) => (typeof word === 'string' ? { name: word, also: [] } : word));
  const capital = (name: string) => name.charAt(0).toLocaleUpperCase() + name.slice(1);
  const fromDictionary: Omit<GrocerySuggestion, 'onList'>[] = words
    .map((entry, index) => {
      let best = { name: entry.name, rank: rank(entry.name) };
      for (const other of entry.also) {
        const value = rank(other);
        if (value >= 0 && (best.rank < 0 || value < best.rank)) best = { name: capital(other), rank: value };
      }
      return { name: best.name, index, rank: best.rank };
    })
    .filter((candidate) => candidate.rank >= 0)
    .sort((a, b) => a.rank - b.rank || a.index - b.index)
    .filter((candidate) => fresh(candidate.name))
    .map((candidate) => ({ name: candidate.name, unit: '', amount: null, source: 'dictionary', match: matchIn(candidate.name) }));
  // Exactly what was typed comes first (green when it is on the list already), so it shows before Return whether it is
  const all = [...fromHistory, ...fromDictionary];
  const exact = all.findIndex((entry) => loose(entry.name) === text);
  if (exact > 0) all.unshift(...all.splice(exact, 1));
  return all.slice(0, limit).map(marked);
}

/**
 * How far apart two words are: letters added, left out, changed, or two neighbours swapped each count one (optimal
 * string alignment). Stops counting past `limit`, which is all that is asked.
 */
export function typoDistance(a: string, b: string, limit = 2): number {
  if (Math.abs(a.length - b.length) > limit) return limit + 1;
  let before: number[] = [];
  let previous = Array.from({ length: b.length + 1 }, (_, index) => index);
  for (let i = 1; i <= a.length; i++) {
    const current = [i];
    let best = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let value = Math.min(previous[j] + 1, current[j - 1] + 1, previous[j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) value = Math.min(value, before[j - 2] + 1);
      current.push(value);
      best = Math.min(best, value);
    }
    if (best > limit) return limit + 1;
    before = previous;
    previous = current;
  }
  return previous[b.length];
}

/** A row under the line (or a chip on the keyboard) while writing on the list. */
export type LineSuggestion = {
  /** The name to put on the list; for the typed row, the text as written (with its amount). */
  name: string;
  /** typed: exactly what was written (Return adds it); the others are names from the history or the dictionary. */
  source: 'typed' | 'history' | 'dictionary';
  /** Where the typed text is in the name, to show it in bold; null for the typed row and a near match. */
  match: [start: number, end: number] | null;
  /** Still to buy on the list already. Tab on it adds nothing (the line on the list gives a small shake instead). */
  onList: boolean;
  /** Found despite a typo ("tomatos" finds Tomatoes): it comes after every name that starts with what was typed. */
  near?: boolean;
};

/** A line as written, and its amount and name as `parseIngredientLine` reads them ("2 chi": 2, "chi"). */
export type WrittenLine = { text: string; amount: number | null; name: string };

export type LineSuggestions = {
  rows: LineSuggestion[];
  /** The row Tab takes: the first name suggested, or the typed row when there is none. Null with nothing typed. */
  tab: number | null;
  /** The rest of the Tab row's name after what was typed, shown in grey after the caret; empty when it doesn't continue it. */
  ghost: string;
};

/**
 * The suggestions while writing a line on the grocery list. Names never bring an amount; an amount typed before the
 * name stays with whatever is chosen. What was typed comes first, as typed (Return adds it), unless it is exactly a
 * name; then the names that start with it or have a word that does (history first, then the dictionary), then names
 * it misses by a typo. Tab (and the grey rest after the caret) finishes the first name that goes on from what was typed,
 * even when what was typed is a name already. Changing a line on the list (`editing`, its name before the change) leaves out what is on the
 * list already but its own name.
 */
export function lineSuggestions(
  history: BoughtBefore,
  dictionary: (string | { name: string; also: string[] })[],
  line: WrittenLine,
  items: GroceryItem[],
  options: { editing?: string; limit?: number } = {},
): LineSuggestions {
  const limit = options.limit ?? 8;
  const text = line.text;
  const term = (line.amount === null ? text : line.name).trim();
  if (!loose(term)) return { rows: [], tab: null, ghost: '' };
  const editing = options.editing === undefined ? null : loose(options.editing);

  // More than are shown, so a plain name further down the dictionary isn't cut before it is put first
  let found = grocerySuggestions(history, dictionary, term, items, [], limit * 4).map((entry): LineSuggestion => ({
    name: entry.name,
    source: entry.source,
    match: entry.match,
    onList: entry.onList,
  }));
  // Names that start with it before those with a later word that does (Milk before Oat milk), history first in each
  // and among the dictionary's, a plain name before the longer ones it begins (Cheese before Cheese slices, Käse before
  // Käsescheiben, Peanuts before Peanut butter), whatever their place in the dictionary
  const starts = (entry: LineSuggestion) => loose(entry.name).startsWith(loose(term));
  const fromDictionary = found.filter((entry) => starts(entry) && entry.source !== 'history');
  const plain = (entry: LineSuggestion) =>
    fromDictionary.some((other) => other !== entry && loose(other.name).startsWith(loose(entry.name)));
  // Then names with a later word that starts with it (Frozen dumplings for "dum"): offered, but never Tab's, which only
  // finishes a name after the caret. No near misses
  found = beforeLonger([
    ...found.filter((entry) => starts(entry) && entry.source === 'history'),
    ...fromDictionary.filter(plain),
    ...fromDictionary.filter((entry) => !plain(entry)),
    ...found.filter((entry) => !starts(entry)),
  ]).slice(0, limit);
  if (editing !== null) {
    // Renaming a line into something else already on the list makes no sense. Its own name is offered, as not on the
    // list: a letter deleted by mistake ("Mil" from Milk) is put back with Tab
    found = found
      .filter((entry) => !entry.onList || loose(entry.name) === editing)
      .map((entry) => (loose(entry.name) === editing ? { ...entry, onList: false } : entry));
  }

  const exact = found.some((entry) => loose(entry.name) === loose(term));
  const rows: LineSuggestion[] = exact ? found : [{ name: text.trim(), source: 'typed', match: null, onList: false }, ...found.slice(0, limit - 1)];
  // Tab finishes a name that goes on from what was typed, also when that is a name already ("bre", remembered from a
  // slip, still offers Bread; "milk" Milk chocolate): Return is there to add exactly what was typed. Of those, the one
  // added most often that isn't on the list ("mi" finishes Milk, added every week, and Mince once Milk is on the
  // list); added often means at least twice, so one purchase doesn't outrank a plain name (Bread before Bread rolls
  // bought once). The first in the order above among equals, and the first on the list when all are. With none, Tab
  // adds the name typed, or what was typed, like Return
  const often = (entry: LineSuggestion) => {
    if (entry.source !== 'history') return 0;
    const times = history.find((bought) => loose(bought.name) === loose(entry.name))?.times ?? 1;
    return times >= 2 ? times : 0;
  };
  const goesOn = rows.map((entry, index) => ({ entry, index })).filter(({ entry }) => entry.source !== 'typed' && starts(entry) && loose(entry.name) !== loose(term));
  const free = goesOn.filter(({ entry }) => !entry.onList);
  const best = free.reduce<{ entry: LineSuggestion; index: number } | null>((top, next) => (!top || often(next.entry) > often(top.entry) ? next : top), null);
  const longer = best ? best.index : (goesOn[0]?.index ?? -1);
  const tab = longer >= 0 ? longer : rows.findIndex((entry) => entry.source !== 'typed' && starts(entry));
  const target = tab >= 0 ? tab : 0;
  const name = rows[target].name;
  const ghost = rows[target].source !== 'typed' ? name.slice(term.length) : '';
  return { rows, tab: target, ghost };
}

/**
 * The same names, each plain name moved up to just before the first longer one it begins, whichever came first: Bread
 * from the dictionary before Bread rolls bought before, so "bre" offers (and Tab finishes) Bread. Nothing else moves:
 * what was bought before still comes before the dictionary's other names.
 */
/**
 * Whether `longer` is a name made from `name`, its plural ending aside: "Peanut butter" from Peanuts (an English
 * ending, then a new word), "Erdnussbutter" from Erdnüsse and "Mandelmilch" from Mandeln (a German ending, then a
 * compound). "Strawberries" isn't made from Straws: an English ending needs a word after it.
 */
function madeFrom(longer: string, name: string): boolean {
  if (longer.length <= name.length) return false;
  if (longer.startsWith(name)) return true;
  const english = ['es', 's'].some((end) => name.endsWith(end) && longer.startsWith(`${name.slice(0, -end.length)} `));
  const german = ['en', 'n', 'e'].some((end) => name.endsWith(end) && name.length - end.length >= 4 && longer.startsWith(name.slice(0, -end.length)));
  return english || german;
}

function beforeLonger(list: LineSuggestion[]): LineSuggestion[] {
  const ordered: LineSuggestion[] = [];
  for (const entry of list) {
    const name = loose(entry.name);
    // Peanuts before Peanut butter, Erdnüsse before Erdnussbutter
    const at = ordered.findIndex((other) => madeFrom(loose(other.name), name));
    if (at < 0) ordered.push(entry);
    else ordered.splice(at, 0, entry);
  }
  return ordered;
}

/**
 * The line with a suggestion taken in place of what was typed after its amount: "2 chi" and Chickpeas make "2 chickpeas"
 * in English, "2 Zwiebeln" in German, where nouns keep their capital. With no amount the name stays as it is.
 */
export function withSuggestion(line: WrittenLine, name: string, language: 'en' | 'de'): string {
  const text = line.text;
  if (line.amount === null) return name;
  const term = line.name.trim();
  const at = term ? text.toLocaleLowerCase().lastIndexOf(term.toLocaleLowerCase()) : -1;
  const before = (at >= 0 ? text.slice(0, at) : `${text.trimEnd()} `).replace(/\s*$/, ' ');
  const shown = language === 'en' ? name.charAt(0).toLocaleLowerCase() + name.slice(1) : name;
  return before + shown;
}

/**
 * Which of a recipe's lines are the things named to buy ("limes" is "lime juice"), by their place. The closest name
 * counts: the same one, else one with all its words, else one that is part of it ("basil" for "fresh basil"), so rice at
 * home isn't bought for "rice vinegar".
 */
export function linesNamed(lines: string[], names: string[]): Set<number> {
  const own = lines.map(wordsIn);
  const found = new Set<number>();
  for (const name of names) {
    const words = wordsIn(name);
    if (!words.length) continue;
    const ways = [
      (line: string[]) => within(words, line) && within(line, words),
      (line: string[]) => within(words, line),
      (line: string[]) => line.length > 0 && within(line, words),
      (line: string[]) => within(words, line, startsWord),
    ];
    const way = ways.find((each) => own.some(each));
    if (way) own.forEach((line, index) => way(line) && found.add(index));
  }
  return found;
}

/** Without accents, so a plural that changes the vowel is still the word (Apfel, \u00c4pfel). Short words only count alone (Ei). */
const wordsIn = (name: string) => {
  const all = name.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  const long = all.filter((word) => word.length > 2);
  return long.length ? long : all;
};
const within = (few: string[], many: string[], same = sameWord) => few.every((word) => many.some((other) => same(word, other)));
/** "lime" and "limes", "cherry" and "cherries", "Limette" and "Limetten", but not "rice" and "ricotta". */
function sameWord(one: string, other: string): boolean {
  const [short, long] = one.length <= other.length ? [one, other] : [other, one];
  if (short.endsWith('y') && long === `${short.slice(0, -1)}ies`) return true;
  return long.startsWith(short) && ['', 's', 'es', 'n', 'en', 'e', 'er'].includes(long.slice(short.length));
}
/** A German word made of the other and more: "Limettensaft" for "Limetten". */
const startsWord = (word: string, other: string) => word.length > 3 && other.startsWith(word);

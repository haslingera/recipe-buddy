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
  const keep = options.keepInPlace;
  const inPlace = (row: GroceryRow) => !row.ticked || Boolean(keep && row.items.every((item) => keep.has(item.id)));
  const order = options.order === 'newestLast' ? newestLast : newestFirst;
  return {
    open: order(all.filter(inPlace)),
    ticked: all.filter((row) => !inPlace(row)).sort((a, b) => lastTicked(b).localeCompare(lastTicked(a))),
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

/** How many typos a word of this length forgives: none in very short words, one in short ones, two in longer ones. */
const forgiven = (length: number) => (length < 3 ? 0 : length < 7 ? 1 : 2);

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
 * it misses by a typo. Changing a line on the list (`editing`, its name before the change) leaves out what is on the
 * list already, and shows nothing while the only suggestion is the line's own name.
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
  // Käsescheiben), whatever their place in the dictionary
  const starts = (entry: LineSuggestion) => loose(entry.name).startsWith(loose(term));
  const fromDictionary = found.filter((entry) => starts(entry) && entry.source !== 'history');
  const plain = (entry: LineSuggestion) =>
    fromDictionary.some((other) => other !== entry && loose(other.name).startsWith(loose(entry.name)));
  found = [
    ...found.filter((entry) => starts(entry) && entry.source === 'history'),
    ...fromDictionary.filter(plain),
    ...fromDictionary.filter((entry) => !plain(entry)),
    ...found.filter((entry) => !starts(entry)),
  ].slice(0, limit);
  // Near misses, after the names that start with what was typed
  const tolerance = forgiven(loose(term).length);
  if (tolerance && found.length < limit) {
    const taken = new Set(found.map((entry) => loose(entry.name)));
    const words = dictionary.map((word) => (typeof word === 'string' ? { name: word, also: [] as string[] } : word));
    const candidates: { name: string; source: 'history' | 'dictionary'; forms: string[] }[] = [
      ...history.map((entry) => ({ name: entry.name, source: 'history' as const, forms: [entry.name] })),
      ...words.map((entry) => ({ name: entry.name, source: 'dictionary' as const, forms: [entry.name, ...entry.also] })),
    ];
    const key = loose(term);
    const near = candidates
      .map((candidate, index) => {
        // The whole name, or as much of it as was typed, so a typo is forgiven while the word is still being written
        const distances = candidate.forms.flatMap((form) => [loose(form), loose(form).slice(0, key.length)].map((each) => typoDistance(key, each, tolerance)));
        return { candidate, index, distance: Math.min(...distances) };
      })
      .filter((each) => each.distance <= tolerance)
      .sort((a, b) => a.distance - b.distance || a.index - b.index);
    for (const { candidate } of near) {
      if (found.length >= limit) break;
      if (taken.has(loose(candidate.name))) continue;
      taken.add(loose(candidate.name));
      found.push({ name: candidate.name, source: candidate.source, match: null, onList: onList(candidate.name, items), near: true });
    }
  }
  if (editing !== null) {
    // Renaming a line into something already on the list makes no sense; its own name is not a suggestion
    found = found.filter((entry) => !entry.onList && loose(entry.name) !== editing);
    if (loose(term) === editing) return { rows: [], tab: null, ghost: '' };
  }

  const exact = found.some((entry) => loose(entry.name) === loose(term));
  const rows: LineSuggestion[] = exact ? found : [{ name: text.trim(), source: 'typed', match: null, onList: false }, ...found.slice(0, limit - 1)];
  const tab = rows.findIndex((entry) => entry.source !== 'typed');
  const target = tab >= 0 ? tab : 0;
  const name = rows[target].name;
  const ghost = rows[target].source !== 'typed' && loose(name).startsWith(loose(term)) ? name.slice(term.length) : '';
  return { rows, tab: target, ghost };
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

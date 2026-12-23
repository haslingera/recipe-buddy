// Filtering the overview by stars, time, tags and ingredients, and the sentence that says what is chosen ("I’m
// looking for something with garlic, ready in an hour or less"). Pure, so it is tested with `npm test`. Spec mock: docs/mocks/recipe-filters.html.
import type { Recipe } from '@/types/recipe';

import { dictionaryIn } from './groceryDictionary';
import { fold } from './search';
import type { AppLanguage } from './translation';

/** What is chosen. `ingredients` are keys (`ingredientKey`), so "egg" and "eggs" are the same one. */
export type RecipeFilters = {
  /** This many stars or more. */
  stars: number | null;
  /** Ready in this many minutes or less, preparation and cooking together. */
  minutes: 30 | 60 | null;
  tags: string[];
  ingredients: string[];
};

export const noFilters: RecipeFilters = { stars: null, minutes: null, tags: [], ingredients: [] };

export function anyFilter(filters: RecipeFilters): boolean {
  return filters.stars !== null || filters.minutes !== null || filters.tags.length > 0 || filters.ingredients.length > 0;
}

/**
 * The ingredient itself, without what follows a comma or stands in brackets, and without a percentage: "butter, soft"
 * is "butter", "Milch 3,5 % Fett" is "Milch".
 */
export function ingredientName(name: string): string {
  const plain = name.replace(/\d+(?:[.,]\d+)?\s*%(?:\s*(?:fett|fat)\b)?/gi, ' ');
  return plain.split(/[,(]/)[0].replace(/\s+/g, ' ').trim() || name.trim();
}

// What recipes write that the dictionary doesn't have, by the name it has
const recipeNames: Record<AppLanguage, Record<string, string[]>> = {
  en: { Garlic: ['garlic clove', 'garlic cloves', 'clove of garlic', 'cloves of garlic'], Chillies: ['chili', 'chilis', 'chilies', 'chilli', 'chillis'] },
  de: { Knoblauch: ['Knoblauchzehe', 'Knoblauchzehen'], Paprika: ['Paprikaschote', 'Paprikaschoten'], Chilischoten: ['Chili', 'Chilis'] },
};
// Right in a shop, wrong in a recipe: there squash is a vegetable, not cordial, and a pickle a gherkin, not chutney
const shopOnly = ['squash', 'pickle'];

// How several of a thing end, tried both ways: on a name the dictionary doesn't have ("egg" is its "Eggs", "Zwiebel" its
// "Zwiebeln"), and on the dictionary's own names ("Gurken" is its "Gurke")
const plurals: Record<AppLanguage, string[]> = { en: ['s', 'es'], de: ['n', 'en', 'er', 'e', 's', 'se'] };

// The grocery dictionary's names (and their other names) in each language, folded, each pointing at its entry
const known: Partial<Record<AppLanguage, Map<string, string>>> = {};

function knownNames(language: AppLanguage): Map<string, string> {
  const ready = known[language];
  if (ready) return ready;
  const names = new Map<string, string>();
  const words = dictionaryIn(language);
  // An entry's own name first, so another entry's other name never takes it
  for (const { name } of words) if (!names.has(fold(name))) names.set(fold(name), fold(name));
  for (const { name, also } of words) for (const other of [...also, ...(recipeNames[language][name] ?? [])]) {
    if (!names.has(fold(other)) && !shopOnly.includes(fold(other))) names.set(fold(other), fold(name));
  }
  // Last, so a guessed form never takes a real name
  for (const [name, key] of [...names]) {
    for (const ending of plurals[language]) if (!names.has(name + ending)) names.set(name + ending, key);
  }
  known[language] = names;
  return names;
}

/** What an ingredient counts as: one and several of it, and its other names in the grocery dictionary, are the same. */
export function ingredientKey(name: string, language: AppLanguage): string {
  const own = fold(ingredientName(name)).replace(/\s+/g, ' ');
  const names = knownNames(language);
  const exact = names.get(own);
  if (exact) return exact;
  const several = plurals[language].map((ending) => own + ending);
  if (language === 'en' && own.endsWith('y')) several.push(`${own.slice(0, -1)}ies`);
  for (const form of several) {
    const found = names.get(form);
    if (found) return found;
  }
  return own;
}

// In nearly every recipe, so choosing one says nothing: left out of the suggestions until typed
const always = {
  en: ['salt', 'sea salt', 'flaky salt', 'pepper', 'black pepper', 'salt and pepper', 'water', 'warm water', 'oil', 'vegetable oil', 'neutral oil'],
  de: ['Salz', 'Meersalz', 'Pfeffer', 'schwarzer Pfeffer', 'Salz und Pfeffer', 'Wasser', 'warmes Wasser', 'Öl', 'Pflanzenöl', 'neutrales Öl'],
};

export type FilterIngredient = {
  key: string;
  /** As most of the recipes write it. */
  name: string;
};

export type IngredientIndex = {
  /** Every ingredient, the one most recipes use first, then alphabetically. */
  all: FilterIngredient[];
  /** The keys of each recipe's ingredients, by the recipe's id. */
  byRecipe: Map<string, Set<string>>;
};

/** The recipes' ingredients, for `fitsFilters` and the suggestions. Give the recipes as shown, in the app's language. */
export function indexIngredients(recipes: Pick<Recipe, 'id' | 'ingredients'>[], language: AppLanguage): IngredientIndex {
  const byRecipe = new Map<string, Set<string>>();
  const found = new Map<string, { recipes: number; names: Map<string, number> }>();
  for (const recipe of recipes) {
    const keys = new Set<string>();
    for (const ingredient of recipe.ingredients) {
      const name = ingredientName(ingredient.name);
      const key = ingredientKey(name, language);
      if (!key) continue;
      const entry = found.get(key) ?? { recipes: 0, names: new Map<string, number>() };
      if (!keys.has(key)) entry.recipes += 1;
      entry.names.set(name, (entry.names.get(name) ?? 0) + 1);
      found.set(key, entry);
      keys.add(key);
    }
    byRecipe.set(recipe.id, keys);
  }
  const all = [...found]
    .map(([key, { recipes: count, names }]) => ({ key, count, name: [...names].sort((a, b) => b[1] - a[1])[0][0] }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, language))
    .map(({ key, name }) => ({ key, name }));
  return { all, byRecipe };
}

/**
 * The ingredients to choose from: the most used while nothing is typed (without salt, water and the like), else those
 * with a word that starts with what is typed, the ones that start with it first.
 */
export function offeredIngredients(all: FilterIngredient[], typed: string, language: AppLanguage, limit = 5): FilterIngredient[] {
  const text = fold(typed).trim();
  if (!text) {
    const left = new Set(always[language].map((name) => ingredientKey(name, language)));
    return all.filter(({ key }) => !left.has(key)).slice(0, limit);
  }
  const starts = all.filter(({ name }) => fold(name).startsWith(text));
  const later = all.filter((entry) => !starts.includes(entry) && fold(entry.name).split(/[\s-]+/).some((word) => word.startsWith(text)));
  return [...starts, ...later].slice(0, limit);
}

/** Without the tags and ingredients no recipe has (any more): they stop filtering by themselves. */
export function activeFilters(chosen: RecipeFilters, tags: string[], ingredients: FilterIngredient[]): RecipeFilters {
  const keys = new Set(ingredients.map(({ key }) => key));
  return { ...chosen, tags: chosen.tags.filter((tag) => tags.includes(tag)), ingredients: chosen.ingredients.filter((key) => keys.has(key)) };
}

/** Whether a recipe has everything chosen. One without a rating or a time doesn't fit once that is asked for. */
export function fitsFilters(
  recipe: Pick<Recipe, 'id' | 'rating' | 'prepTime' | 'cookTime' | 'tags'>,
  filters: RecipeFilters,
  byRecipe: IngredientIndex['byRecipe'],
): boolean {
  if (filters.stars !== null && (recipe.rating ?? 0) < filters.stars) return false;
  if (filters.minutes !== null) {
    const time = (recipe.prepTime ?? 0) + (recipe.cookTime ?? 0);
    if (!time || time > filters.minutes) return false;
  }
  if (filters.tags.some((tag) => !recipe.tags.includes(tag))) return false;
  const keys = byRecipe.get(recipe.id);
  return filters.ingredients.every((key) => keys?.has(key));
}

/** A piece of the sentence; `chosen` for the words the person chose, which stand out. */
export type SentencePart = { text: string; chosen: boolean };

/** What the sentence is made of, in the app's language (`filters` in the translations). `slot` is where the chosen words go. */
export type SentenceWords = {
  lookingFor: string;
  lookingForWith: string;
  within: string;
  halfHour: string;
  hour: string;
  atLeast: string;
  exactly: string;
  stars: (count: number) => string;
  tag: string;
  tags: string;
  and: string;
  more: (count: number) => string;
};

/** Where the chosen words go in a piece of the sentence. */
export const slot = '%';

/** The chosen things in a row: all of up to two, of more the first two and how many there are besides. */
function listed(items: string[], words: SentenceWords): SentencePart[] {
  const chosen = (text: string) => ({ text, chosen: true });
  const plain = (text: string) => ({ text, chosen: false });
  if (items.length === 1) return [chosen(items[0])];
  if (items.length === 2) return [chosen(items[0]), plain(words.and), chosen(items[1])];
  return [chosen(items[0]), plain(', '), chosen(items[1]), plain(words.and), chosen(words.more(items.length - 2))];
}

function filled(piece: string, inside: SentencePart[]): SentencePart[] {
  const [before, after] = piece.split(slot);
  return [{ text: before, chosen: false }, ...inside, { text: after ?? '', chosen: false }];
}

/** The sentence for what is chosen, naming only that. `ingredientNames` are the chosen ingredients as they read. */
export function filterSentence(filters: RecipeFilters, ingredientNames: string[], words: SentenceWords): SentencePart[] {
  const one = (text: string) => [{ text, chosen: true }];
  const clauses: SentencePart[][] = [];
  if (filters.minutes !== null) clauses.push(filled(words.within, one(filters.minutes === 30 ? words.halfHour : words.hour)));
  if (filters.stars !== null) clauses.push(filled(filters.stars === 5 ? words.exactly : words.atLeast, one(words.stars(filters.stars))));
  if (filters.tags.length) clauses.push(filled(filters.tags.length === 1 ? words.tag : words.tags, listed(filters.tags, words)));
  const start = ingredientNames.length ? filled(words.lookingForWith, listed(ingredientNames, words)) : [{ text: words.lookingFor, chosen: false }];
  const parts = [
    ...start,
    ...clauses.flatMap((clause, index) => [{ text: index === 0 && !ingredientNames.length ? ' ' : ', ', chosen: false }, ...clause]),
    { text: '.', chosen: false },
  ];
  // Neighbouring plain pieces as one, and no empty ones
  return parts.reduce<SentencePart[]>((joined, part) => {
    const last = joined[joined.length - 1];
    if (!part.text) return joined;
    if (last && last.chosen === part.chosen) return [...joined.slice(0, -1), { ...last, text: last.text + part.text }];
    return [...joined, part];
  }, []);
}

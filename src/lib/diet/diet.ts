// The quiet hints after a recipe's ingredients: "(not vegan, try oat milk)". The model says once per ingredient what it
// contains and what could stand in for it (`IngredientDiet`, kept with the recipe's nutrition and the same for
// everyone); what the person eats (`src/lib/foodPreferences.ts`) stays theirs, and the two meet only here, on their
// device. Pure, so it is tested with `npm test`.
import { stampOf } from '../translation';

import type { FoodContent, Ingredient, IngredientDiet, Recipe, RecipeNutrition } from '@/types/recipe';

export const diets = ['everything', 'pescetarian', 'vegetarian', 'vegan'] as const;
export type Diet = (typeof diets)[number];

/** What can always be left out, in the order the page offers them. */
export const exclusions = ['gluten', 'dairy', 'nuts', 'eggs', 'fish', 'soy'] as const;
export type Exclusion = (typeof exclusions)[number];

export type FoodPreferences = {
  diet: Diet;
  without: Exclusion[];
  /** As typed. No hints for these; they only keep a substitute from being one of them. */
  dislikes: string[];
};

export const noPreferences: FoodPreferences = { diet: 'everything', without: [], dislikes: [] };

/** Everything an ingredient can contain that a preference is about. `animal`: honey and the like, only vegans leave it. */
export const foodContents: FoodContent[] = ['meat', 'fish', 'dairy', 'eggs', 'animal', 'gluten', 'nuts', 'soy'];

const leftOutBy: Record<Diet, FoodContent[]> = {
  everything: [],
  pescetarian: ['meat'],
  vegetarian: ['meat', 'fish'],
  vegan: ['meat', 'fish', 'dairy', 'eggs', 'animal'],
};

/** Everything the person doesn't eat: by their diet, and what is always left out. */
export const leftOut = ({ diet, without }: Pick<FoodPreferences, 'diet' | 'without'>): FoodContent[] => [...leftOutBy[diet], ...without];

export const maxDislikes = 50;
const maxDislikeLength = 40;

/** Preferences from the device's storage or the account, whatever is in there. */
export function preferencesFrom(value: unknown): FoodPreferences {
  const { diet, without, dislikes } = (value ?? {}) as Partial<Record<keyof FoodPreferences, unknown>>;
  return {
    diet: diets.find((each) => each === diet) ?? 'everything',
    without: exclusions.filter((each) => Array.isArray(without) && without.includes(each)),
    dislikes: Array.isArray(dislikes) ? dislikes.filter((each): each is string => typeof each === 'string' && each.trim() !== '').slice(0, maxDislikes) : [],
  };
}

/** Adds what was typed, split at commas, without what is there already. */
export function addDislikes(dislikes: string[], text: string): string[] {
  const next = [...dislikes];
  for (const part of text.split(',')) {
    const name = part.replace(/\s+/g, ' ').trim().slice(0, maxDislikeLength).trim();
    if (name && next.length < maxDislikes && !next.some((other) => other.toLocaleLowerCase() === name.toLocaleLowerCase())) next.push(name);
  }
  return next;
}

/** Whether anything is set that gives hints. */
export function wantsHints({ diet, without }: FoodPreferences): boolean {
  return diet !== 'everything' || without.length > 0;
}

/** What an ingredient's answer is made from: only its name, so another amount asks nothing anew. */
export function dietStamp(ingredient: Pick<Ingredient, 'name'>): string {
  return stampOf(ingredient.name);
}

type Known = Record<string, IngredientDiet> | undefined;

/** The ingredients nothing is known about yet, or only for another name. */
export function dietToAsk(ingredients: Ingredient[], known: Known): Ingredient[] {
  return ingredients.filter((ingredient) => ingredient.name.trim() && known?.[ingredient.id]?.stamp !== dietStamp(ingredient));
}

/** The recipe's nutrition with these answers in it, without those of ingredients that are gone or were renamed. */
export function withDiet(recipe: Pick<Recipe, 'ingredients' | 'nutrition'>, answers: Record<string, IngredientDiet>): RecipeNutrition {
  const diet: Record<string, IngredientDiet> = {};
  for (const ingredient of recipe.ingredients) {
    const entry = answers[ingredient.id] ?? recipe.nutrition?.diet?.[ingredient.id];
    if (entry && entry.stamp === dietStamp(ingredient)) diet[ingredient.id] = entry;
  }
  return { ...(recipe.nutrition ?? { ingredients: {} }), diet };
}

export type DietHint = {
  /** What it goes against: a thing always left out, or the diet. */
  reason: Exclusion | Exclude<Diet, 'everything'>;
  /** False when it depends on the product: then the hint says to check the label. */
  sure: boolean;
  /** What to use instead, in both app languages; null when nothing that fits is known. */
  instead: { de: string; en: string } | null;
  /** Nothing replaces it, but the dish works without it. */
  fine: boolean;
};

const has = (content: FoodContent[], left: readonly FoodContent[]) => content.some((each) => left.includes(each));

/** The hint for one ingredient, or null when nothing is known to go against what the person eats. */
export function dietHint(entry: IngredientDiet, preferences: FoodPreferences): DietHint | null {
  const { diet, without, dislikes } = preferences;
  // One reason only: what surely doesn't fit before what may not, and what is always left out before the diet
  const reasonIn = (content: FoodContent[]) =>
    without.find((each) => content.includes(each)) ?? (diet !== 'everything' && has(content, leftOutBy[diet]) ? diet : undefined);
  const sure = reasonIn(entry.contains);
  const reason = sure ?? reasonIn(entry.maybe ?? []);
  if (!reason) return null;
  if (!sure) return { reason, sure: false, instead: null, fine: false };
  // The substitute has to fit everything set, not only this reason
  const left = leftOut(preferences);
  const disliked = (name: string) => dislikes.some((each) => name.toLocaleLowerCase().includes(each.toLocaleLowerCase()));
  const instead = entry.instead?.find((each) => !has(each.contains, left) && !disliked(each.de) && !disliked(each.en));
  return { reason, sure: true, instead: instead ? { de: instead.de, en: instead.en } : null, fine: !instead && Boolean(entry.fine) };
}

type Translate = (key: string, options?: Record<string, unknown>) => string;

/** The hint as it reads after the ingredient, in brackets. */
export function dietHintText(hint: DietHint, language: 'de' | 'en', t: Translate): string {
  const what = t(`diet.what.${hint.reason}`);
  const not = t('diet.not', { what });
  if (!hint.sure) return `(${t('diet.maybe', { what })})`;
  if (hint.instead) return `(${t('diet.instead', { not, name: hint.instead[language] })})`;
  return `(${hint.fine ? t('diet.fine', { not }) : not})`;
}

/** Every hint of a recipe as text, by ingredient id. `recipe` as written, not as translated: the answers go by its names. */
export function dietHints(recipe: Pick<Recipe, 'ingredients'>, known: Known, preferences: FoodPreferences, language: 'de' | 'en', t: Translate): Record<string, string> {
  const texts: Record<string, string> = {};
  if (!known || !wantsHints(preferences)) return texts;
  for (const ingredient of recipe.ingredients) {
    const entry = known[ingredient.id];
    const hint = entry && entry.stamp === dietStamp(ingredient) ? dietHint(entry, preferences) : null;
    if (hint) texts[ingredient.id] = dietHintText(hint, language, t);
  }
  return texts;
}

/** Names as a sentence lists them: "tomatoes, eggs and feta". */
export const listed = (names: string[], t: Translate) =>
  names.length > 1 ? `${names.slice(0, -1).join(', ')} ${t('foodPreferences.and')} ${names[names.length - 1]}` : (names[0] ?? '');

/** What Just cook's suggestions leave out, in one line: "Suggestions are vegetarian and without nuts." Null when nothing is set. */
export function suggestionsLine({ diet, without, dislikes }: FoodPreferences, t: Translate): string | null {
  const names = [...(diet === 'pescetarian' ? [t('justCook.suggestions.meat')] : []), ...without.map((each) => t(`foodPreferences.without.${each}`))];
  if (diet === 'vegetarian' || diet === 'vegan') return names.length ? t(`justCook.suggestions.dietWithout.${diet}`, { names: listed(names, t) }) : t(`justCook.suggestions.diet.${diet}`);
  if (names.length) return t('justCook.suggestions.without', { names: listed(names, t) });
  return dislikes.length ? t('justCook.suggestions.dislikes') : null;
}

const shownDislikes = 3;

/** What is set, in a line for the settings: "Vegan, always without nuts". Null when nothing is. */
export function preferencesLine({ diet, without, dislikes }: FoodPreferences, t: Translate): string | null {
  const list = (names: string[]) => listed(names, t);
  const left = without.length ? list(without.map((each) => t(`foodPreferences.without.${each}`))) : null;
  const eats = diet === 'everything' ? null : t(`foodPreferences.diets.${diet}`);
  if (eats && left) return `${eats}, ${t('foodPreferences.alsoWithout', { names: left })}`;
  if (eats) return eats;
  if (left) return t('foodPreferences.onlyWithout', { names: left });
  if (!dislikes.length) return null;
  // The first few: there may be dozens
  const more = dislikes.length - shownDislikes;
  return t('foodPreferences.onlyDislikes', { names: more > 0 ? `${dislikes.slice(0, shownDislikes).join(', ')} …` : list(dislikes) });
}

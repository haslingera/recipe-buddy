// A recipe in the app's other language. Recipes are stored as they were written; what another language needs is
// translated once and kept on the recipe (`translations`): the search card (title, tags, ingredients) comes with the
// import or when a list needs it, the rest (description, steps) the first time the recipe is opened in that language.
// Each part carries a stamp of what it was made from, so after an edit it is simply not used until it is made again.
// Pure, so it is tested with `npm test`.
import { findUnitKey } from './units';

import type { Ingredient, Recipe, RecipeTranslation, RecipeTranslations, TranslatedBody, TranslatedCard } from '@/types/recipe';

/** The app's languages, the ones recipes are translated into. */
export type AppLanguage = 'de' | 'en';
export const appLanguages: AppLanguage[] = ['de', 'en'];

type Content = Pick<Recipe, 'title' | 'tags' | 'ingredients' | 'description' | 'steps'>;

/** A short fingerprint of a value (FNV-1a over its JSON), enough to tell whether it changed. */
export function stampOf(value: unknown): string {
  const text = JSON.stringify(value);
  let hash = 0x811c9dc5;
  for (let index = 0; index < text.length; index++) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(36);
}

/** What a search card is made from: the title, the tags and the ingredients' names, units and groups. */
export function cardStamp(recipe: Pick<Content, 'title' | 'tags' | 'ingredients'>): string {
  return stampOf([recipe.title, recipe.tags, recipe.ingredients.map((item) => [item.id, item.name, item.unit, item.group ?? ''])]);
}

/** What the rest is made from: the description and the steps' text. */
export function bodyStamp(recipe: Pick<Content, 'description' | 'steps'>): string {
  return stampOf([recipe.description, recipe.steps.map((step) => step.text)]);
}

function validCard(recipe: Content, language: AppLanguage): TranslatedCard | null {
  const card = translationsOf(recipe)[language]?.card;
  return card && card.stamp === cardStamp(recipe) ? card : null;
}

function validBody(recipe: Content, language: AppLanguage): TranslatedBody | null {
  const body = translationsOf(recipe)[language]?.body;
  return body && body.stamp === bodyStamp(recipe) && body.steps.length === recipe.steps.length ? body : null;
}

function translationsOf(recipe: Content): RecipeTranslations {
  return (recipe as Partial<Recipe>).translations ?? {};
}

/**
 * Whether a recipe is written in another language than `language`, as far as is known: one whose language isn't
 * known yet counts, as the first translation finds it out.
 */
export function isForeign(recipe: Pick<Recipe, 'language'>, language: AppLanguage): boolean {
  return recipe.language !== language;
}

/** What is still missing to show a recipe in `language`: its card (for lists and search), its body (to open it). */
export function missing(recipe: Recipe, language: AppLanguage): { card: boolean; body: boolean } {
  if (!isForeign(recipe, language)) return { card: false, body: false };
  return { card: !validCard(recipe, language), body: !!(recipe.description || recipe.steps.length) && !validBody(recipe, language) };
}

/**
 * The recipe as shown in `language`: what is translated in place of what is written, the rest as it is. Its ids,
 * amounts, links and everything else stay, so it can be shown, scaled and cooked from like the recipe itself.
 */
export function shownIn(recipe: Recipe, language: AppLanguage): Recipe {
  if (!isForeign(recipe, language)) return recipe;
  const card = validCard(recipe, language);
  const body = validBody(recipe, language);
  if (!card && !body) return recipe;
  return {
    ...recipe,
    ...(card
      ? {
          title: card.title,
          tags: card.tags,
          ingredients: recipe.ingredients.map((item) => translatedIngredient(item, card)),
        }
      : {}),
    ...(body
      ? {
          description: body.description,
          steps: recipe.steps.map((step, index) => ({ ...step, text: body.steps[index] })),
        }
      : {}),
  };
}

function translatedIngredient(item: Ingredient, card: TranslatedCard): Ingredient {
  const translated = card.ingredients[item.id];
  if (!translated) return item;
  const { group: _group, ...rest } = item;
  const group = item.group ? (translated.group ?? item.group) : undefined;
  // A known unit is shown in the active language anyway; only one typed as text is translated
  const unit = !knownUnit(item.unit) && translated.unit ? translated.unit : item.unit;
  return { ...rest, name: translated.name || item.name, unit, ...(group ? { group } : {}) };
}

/** No unit, or one the app knows (stored as its key). */
function knownUnit(unit: string): boolean {
  return !unit || findUnitKey(unit) !== null;
}

/** Whether the recipe shown in `language` is translated, all of it, or only its card. */
export function translatedState(recipe: Recipe, language: AppLanguage): 'own' | 'card' | 'full' {
  if (!isForeign(recipe, language)) return 'own';
  const { card, body } = missing(recipe, language);
  return !card && !body ? 'full' : 'card';
}

/** The translations with a new part for `language`, and without parts that no longer fit the recipe. */
export function withTranslation(recipe: Recipe, language: AppLanguage, part: RecipeTranslation): RecipeTranslations {
  const result: RecipeTranslations = {};
  for (const each of appLanguages) {
    const card = each === language && part.card ? part.card : validCard(recipe, each);
    const body = each === language && part.body ? part.body : validBody(recipe, each);
    if (card || body) result[each] = { ...(card ? { card } : {}), ...(body ? { body } : {}) };
  }
  return result;
}

// What the app asks the server for, and how it reads the answer (src/app/translate+api.ts)

/** One recipe to translate: the card's parts, and the body's when it is opened. */
export type TranslationRequest = {
  id: string;
  card?: { title: string; tags: string[]; ingredients: { id: string; name: string; unit: string; group: string | null }[] };
  body?: { description: string | null; steps: string[] };
};

/** What comes back for one: the language it is written in, and its parts in the language asked for. */
export type TranslationAnswer = {
  id: string;
  language: string | null;
  card?: Omit<TranslatedCard, 'stamp'>;
  body?: Omit<TranslatedBody, 'stamp'>;
};

/** The request for a recipe, with the parts it still needs. */
export function translationRequest(recipe: Recipe, parts: { card: boolean; body: boolean }): TranslationRequest {
  return {
    id: recipe.id,
    ...(parts.card
      ? {
          card: {
            title: recipe.title,
            tags: recipe.tags,
            ingredients: recipe.ingredients.map((item) => ({
              id: item.id,
              name: item.name,
              unit: knownUnit(item.unit) ? '' : item.unit,
              group: item.group ?? null,
            })),
          },
        }
      : {}),
    ...(parts.body ? { body: { description: recipe.description, steps: recipe.steps.map((step) => step.text) } } : {}),
  };
}

/**
 * What to store from an answer: the recipe's language and its translations. A recipe that turns out to be written in
 * the language asked for only gets its language.
 */
export function applyAnswer(recipe: Recipe, language: AppLanguage, answer: TranslationAnswer): Pick<Recipe, 'language' | 'translations'> {
  const written = answer.language ?? recipe.language;
  if (written === language) return { language: written, translations: withTranslation(recipe, language, {}) };
  const part: RecipeTranslation = {};
  if (answer.card) part.card = { ...answer.card, stamp: cardStamp(recipe) };
  if (answer.body && answer.body.steps.length === recipe.steps.length) part.body = { ...answer.body, stamp: bodyStamp(recipe) };
  return { language: written, translations: withTranslation(recipe, language, part) };
}

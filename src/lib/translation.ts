// A recipe in the app's other language. Recipes are stored as they were written; what another language needs is
// translated once and kept on the recipe (`translations`): the search card (title, tags, ingredients) comes with the
// import or when a list needs it, the rest (description, steps) the first time the recipe is opened in that language.
// Each part carries a stamp of what it was made from, so after an edit it is simply not used until it is made again.
// Pure, so it is tested with `npm test`.
import { withWrittenSize } from './ingredientText';
import { findUnitKey } from './units';

import type { Ingredient, KnownTexts, Recipe, RecipeInput, RecipeTranslation, RecipeTranslations, TranslatedBody, TranslatedCard } from '@/types/recipe';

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

/** A recipe's translated card in `language`, if it is still of the recipe as it is. */
export function validCard(recipe: Content, language: AppLanguage): TranslatedCard | null {
  const card = translationsOf(recipe)[language]?.card;
  return card && card.stamp === cardStamp(recipe) ? card : null;
}

function validBody(recipe: Content, language: AppLanguage): TranslatedBody | null {
  const body = translationsOf(recipe)[language]?.body;
  return body && body.stamp === bodyStamp(recipe) && body.steps.length === recipe.steps.length ? body : null;
}

/** What known texts are made for: the card's and the body's parts together. */
export function knownStamp(recipe: Pick<Content, 'title' | 'tags' | 'ingredients' | 'description' | 'steps'>): string {
  return stampOf([cardStamp(recipe), bodyStamp(recipe)]);
}

function validKnown(recipe: Content, language: AppLanguage): KnownTexts | null {
  const known = translationsOf(recipe)[language]?.known;
  return known && known.stamp === knownStamp(recipe) ? known : null;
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
    // Known texts stay until both parts are made from them
    const needsBody = !!(recipe.description || recipe.steps.length);
    const known = card && (body || !needsBody) ? null : validKnown(recipe, each);
    if (card || body || known) result[each] = { ...(card ? { card } : {}), ...(body ? { body } : {}), ...(known ? { known } : {}) };
  }
  return result;
}

// What the app asks the server for, and how it reads the answer (src/app/translate+api.ts)

/** One recipe to translate: the card's parts, and the body's when it is opened. */
export type TranslationRequest = {
  id: string;
  card?: { title: string; tags: string[]; ingredients: { id: string; name: string; unit: string; group: string | null }[] };
  body?: { description: string | null; steps: string[] };
  /** Texts of the parts asked for whose translation is settled already (written → translated), to keep as they are. */
  known?: Record<string, string>;
};

/** What comes back for one: the language it is written in, and its parts in the language asked for. */
export type TranslationAnswer = {
  id: string;
  language: string | null;
  card?: Omit<TranslatedCard, 'stamp'>;
  body?: Omit<TranslatedBody, 'stamp'>;
};

/** The request for a recipe, with the parts it still needs. */
export function translationRequest(recipe: Recipe, parts: { card: boolean; body: boolean }, language?: AppLanguage): TranslationRequest {
  const known = language ? validKnown(recipe, language) : null;
  const sent = new Set([...(parts.card ? textsOf(recipe).card : []), ...(parts.body ? textsOf(recipe).body : [])]);
  const settled = known ? Object.fromEntries(Object.entries(known.texts).filter(([text]) => sent.has(text))) : {};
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
    ...(Object.keys(settled).length ? { known: settled } : {}),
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
  // What was settled before keeps its words, whatever the model made of it
  const known = validKnown(recipe, language)?.texts ?? {};
  const settle = (from: string | null | undefined, to: string): string => (from && known[from]) || to;
  if (answer.card) {
    const ingredients: TranslatedCard['ingredients'] = {};
    for (const item of recipe.ingredients) {
      const translated = answer.card.ingredients[item.id];
      if (!translated) continue;
      ingredients[item.id] = {
        name: settle(item.name, withWrittenSize(item.name, translated.name)),
        ...(translated.unit ? { unit: settle(item.unit, translated.unit) } : {}),
        ...(translated.group ? { group: settle(item.group, translated.group) } : {}),
      };
    }
    part.card = {
      title: settle(recipe.title, answer.card.title),
      tags: answer.card.tags.map((tag, index) => settle(recipe.tags[index], tag)),
      ingredients,
      stamp: cardStamp(recipe),
    };
  }
  if (answer.body && answer.body.steps.length === recipe.steps.length) {
    part.body = {
      description: answer.body.description === null ? null : settle(recipe.description, answer.body.description),
      steps: answer.body.steps.map((step, index) => settle(recipe.steps[index].text, step)),
      stamp: bodyStamp(recipe),
    };
  }
  return { language: written, translations: withTranslation(recipe, language, part) };
}

// Editing a recipe in its translation

type Texts = Pick<Content, 'title' | 'tags' | 'ingredients' | 'description' | 'steps'>;

/** Every text of a recipe that is translated: its card's and its body's. */
function textsOf(recipe: Texts): { card: string[]; body: string[] } {
  return {
    card: [
      recipe.title,
      ...recipe.tags,
      ...recipe.ingredients.flatMap((item) => [item.name, ...(knownUnit(item.unit) ? [] : [item.unit]), ...(item.group ? [item.group] : [])]),
    ].filter(Boolean),
    body: [...(recipe.description ? [recipe.description] : []), ...recipe.steps.map((step) => step.text)].filter(Boolean),
  };
}

/** The card a recipe's texts make, stamped for `written`, the recipe it translates (whose typed units it carries). */
function cardOf(texts: Texts, written: Texts): TranslatedCard {
  return {
    stamp: cardStamp(written),
    title: texts.title,
    tags: texts.tags,
    ingredients: Object.fromEntries(
      texts.ingredients.map((item, index) => [
        item.id,
        { name: item.name, ...(knownUnit(written.ingredients[index].unit) ? {} : { unit: item.unit }), ...(item.group ? { group: item.group } : {}) },
      ]),
    ),
  };
}

function bodyOf(texts: Texts, stamp: string): TranslatedBody {
  return { stamp, description: texts.description, steps: texts.steps.map((step) => step.text) };
}

/** A recipe's texts put through a map, where it has them. */
function mapped(recipe: RecipeInput, map: (text: string) => string): RecipeInput {
  return {
    ...recipe,
    title: map(recipe.title),
    tags: recipe.tags.map(map),
    ingredients: recipe.ingredients.map((item) => {
      const { group, ...rest } = item;
      // A unit key is never in the map; a typed unit may translate to a word that happens to be one ("pinch")
      return { ...rest, name: map(item.name), unit: map(item.unit), ...(group ? { group: map(group) } : {}) };
    }),
    description: recipe.description ? map(recipe.description) : recipe.description,
    steps: recipe.steps.map((step) => ({ ...step, text: map(step.text) })),
  };
}

/**
 * What to store after `recipe` was edited as shown in `language` (its translation). Every text the edit left as it was
 * keeps the words the recipe had, so changing one sentence changes only that sentence in the other language:
 * - if no text changed (only amounts, times, order …), the recipe stays in its language and the edit's texts are its
 *   translation;
 * - otherwise the version edited becomes the recipe as written, and the language it was written in keeps its own
 *   words for everything unchanged: a part all of whose texts are known is its translation at once, the rest is
 *   translated when needed with the known texts kept as they are.
 */
export function editedInTranslation(recipe: Recipe, language: AppLanguage, edited: RecipeInput): RecipeInput {
  const original = recipe.language;
  if (!original || original === language || !appLanguages.includes(original as AppLanguage)) return { ...edited, language, translations: {} };
  const from = original as AppLanguage;
  const shown = shownIn(recipe, language);

  // Shown text → the text as written
  const back = new Map<string, string>();
  const pair = (text: string | null | undefined, written: string | null | undefined) => {
    if (text && written && !back.has(text)) back.set(text, written);
  };
  pair(shown.title, recipe.title);
  shown.tags.forEach((tag, index) => pair(tag, recipe.tags[index]));
  shown.ingredients.forEach((item, index) => {
    const written = recipe.ingredients[index];
    pair(item.name, written.name);
    if (!knownUnit(written.unit)) pair(item.unit, written.unit);
    pair(item.group, written.group);
  });
  pair(shown.description, recipe.description);
  shown.steps.forEach((step, index) => pair(step.text, recipe.steps[index].text));

  const texts = textsOf(edited);
  const cardKnown = texts.card.every((text) => back.has(text));
  const bodyKnown = texts.body.every((text) => back.has(text));
  const toWritten = (text: string) => back.get(text) ?? text;

  if (cardKnown && bodyKnown) {
    const written = mapped(edited, toWritten);
    return { ...written, language: from, translations: { [language]: { card: cardOf(edited, written), body: bodyOf(edited, bodyStamp(written)) } } };
  }

  const inFrom = mapped(edited, toWritten);
  const part: RecipeTranslation = {
    ...(cardKnown ? { card: cardOf(inFrom, edited) } : {}),
    ...(bodyKnown ? { body: bodyOf(inFrom, bodyStamp(edited)) } : {}),
  };
  const used = new Set([...texts.card, ...texts.body]);
  const known = Object.fromEntries([...back].filter(([text]) => used.has(text)));
  if (Object.keys(known).length) part.known = { stamp: knownStamp(edited), texts: known };
  return { ...edited, language, translations: Object.keys(part).length ? { [from]: part } : {} };
}

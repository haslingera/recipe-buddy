// The app's side of importing a recipe from a link: asks the server (src/app/import+api.ts) and turns what comes back
// into a recipe the form can open as a draft.
import * as Crypto from 'expo-crypto';

import type { Ingredient, RecipeInput, RecipeTranslations, Step, StepIngredient } from '@/types/recipe';

import { sessionHeaders } from './account';
import { parseIngredientLine } from './ingredient';
import { nameFromTranslatedLine } from './ingredientText';
import { pageFromPhone } from './pageFromPhone';
import { inOrderOfUse, mergeDuplicates } from './ingredientGroups';
import { pageStamp } from './nutrition/nutrition';
import { clearlyMentioned, usedBefore, type StepLinks } from './stepIngredients';
import type { ImportedDraft } from './recipeImport/jsonLd';
import { cardStamp } from './translation';
import type { ImportError } from './recipeImport/page';

export type LinkImportError = ImportError | 'offline';
export type LinkImportResult = { draft: ImportedDraft; sourceUrl: string } | { error: LinkImportError };

/** Servings the form starts with when the page doesn't say, like a new recipe. */
const fallbackServings = 2;

/** "example.com/x" becomes "https://example.com/x"; anything else is left for the server to judge. */
export function withScheme(text: string): string {
  const value = text.trim();
  return /^[a-z][a-z0-9+.-]*:/i.test(value) ? value : `https://${value}`;
}

/**
 * Asks the server to import a link. `tags` are those of the collection, for the tags it suggests. `opened` is the page
 * as the person has it open in the app (`OpenPageSheet`), logged in; without it the phone reads the page first.
 */
export async function requestImport(url: string, tags: string[] = [], opened?: { html: string; finalUrl: string }): Promise<LinkImportResult> {
  // On iOS and Android the phone reads the page first: some sites turn away the server but not a phone
  const page = opened ?? (await pageFromPhone(url));
  let response: Response;
  try {
    response = await fetch('/import', {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...(await sessionHeaders()) },
      body: JSON.stringify(page === undefined ? { url, tags } : { url, tags, page }),
    });
  } catch {
    return { error: 'offline' };
  }
  const text = await response.text().catch(() => '');
  try {
    const body = JSON.parse(text) as Partial<{ draft: ImportedDraft; sourceUrl: string; error: ImportError; reason: string }>;
    if (body.draft && body.sourceUrl) return { draft: body.draft, sourceUrl: body.sourceUrl };
    if (body.error) {
      // For whoever looks into it in the browser's console; the screen shows the message for the error
      if (body.reason) console.warn(`Import failed: ${body.error} (${body.reason})`);
      return { error: body.error };
    }
  } catch {
    // Not our answer, e.g. a hosting error page
  }
  console.warn(`Import failed: the server answered ${response.status}: ${text.slice(0, 300)}`);
  return { error: 'unavailable' };
}

/**
 * What the import filled in that the source didn't say (the model's `filled`), so the review form can mark it and
 * take it out again. Without these, the form shows the recipe as the source gave it.
 */
export type Fills = {
  title?: string;
  description?: string;
  servings?: number;
  prepTime?: number;
  cookTime?: number;
  /** Ingredients a step names that the list left out: where each was, and the steps that use it. */
  added: { index: number; ingredient: Ingredient; links: { step: number; link: StepIngredient }[] }[];
  /** Amounts a step gives that the list left out: the ingredient with it, and as the source wrote it. */
  amounts: { filled: Ingredient; was: Ingredient }[];
};

/** How many things were filled in, as the notice counts them. */
export function fillCount(fills: Fills): number {
  return (['title', 'description', 'servings', 'prepTime', 'cookTime'] as const).filter((key) => fills[key] !== undefined).length + fills.added.length + fills.amounts.length;
}

/**
 * An imported recipe as the form's starting values: ingredients split into amount, unit and name, each with an id.
 * `sourceUrl` is the page it came from; a recipe read from photos has none.
 */
export function recipeFromDraft(draft: ImportedDraft, sourceUrl: string | null): RecipeInput {
  return importedRecipe(draft, sourceUrl).recipe;
}

/** The recipe of an import, with what the model filled in, if anything. */
export function importedRecipe(draft: ImportedDraft, sourceUrl: string | null): { recipe: RecipeInput; fills: Fills | null } {
  const read = draft.ingredients.map((line, index) => {
    const group = draft.ingredientGroups?.[index];
    return { id: Crypto.randomUUID(), ...parseIngredientLine(line), ...(group ? { group } : {}) };
  });
  // An ingredient listed twice in the same group is one line, each step keeping its part of it
  const { ingredients: merged, steps } = mergeDuplicates(read, stepsWithIngredients(draft, read));
  // Only by the model's own reading: links guessed from the steps' words (a file from another app) are too unsure to
  // move someone's lines by
  const ingredients = draft.stepIngredients ? inOrderOfUse(merged, steps) : merged;
  const recipe: RecipeInput = {
    title: draft.title,
    description: draft.description,
    servings: draft.servings ?? fallbackServings,
    prepTime: draft.prepTime,
    cookTime: draft.cookTime,
    ingredients,
    steps,
    imagePath: null,
    sourceNote: sourceUrl,
    sourceUrl,
    tags: draft.tags ?? [],
    notes: null,
    rating: null,
    language: draft.language ?? null,
    translations: {},
    nutrition: null,
  };
  recipe.translations = cardsOf(draft, read, recipe);
  // The page's own figures, while its ingredients and servings stay as imported (`src/lib/nutrition/nutrition.ts`)
  if (draft.nutrition) recipe.nutrition = { page: { stamp: pageStamp(recipe), perServing: draft.nutrition }, ingredients: {} };
  return { recipe, fills: fillsOf(draft, read, recipe) };
}

/** The search cards that came with the import, by the ingredients' ids. */
function cardsOf(draft: ImportedDraft, read: Ingredient[], recipe: RecipeInput): RecipeTranslations {
  const result: RecipeTranslations = {};
  for (const language of ['de', 'en'] as const) {
    const card = draft.cards?.[language];
    if (!card || language === recipe.language) continue;
    const ingredients: Record<string, { name: string; group?: string }> = {};
    read.forEach((item, index) => {
      const line = card.ingredients[index] ?? '';
      const name = nameFromTranslatedLine(item, line, parseIngredientLine(line), language);
      const group = card.groups[index];
      ingredients[item.id] = { name, ...(group ? { group } : {}) };
    });
    result[language] = { card: { stamp: cardStamp(recipe), title: card.title, tags: card.tags, ingredients } };
  }
  return result;
}

function fillsOf(draft: ImportedDraft, read: Ingredient[], recipe: RecipeInput): Fills | null {
  const filled = draft.filled;
  if (!filled) return null;
  const byId = new Map(recipe.ingredients.map((item, index) => [item.id, { item, index }]));
  const fills: Fills = {
    ...(filled.title && recipe.title ? { title: recipe.title } : {}),
    ...(filled.description && recipe.description ? { description: recipe.description } : {}),
    ...(filled.servings && draft.servings ? { servings: draft.servings } : {}),
    ...(filled.prepTime && recipe.prepTime ? { prepTime: recipe.prepTime } : {}),
    ...(filled.cookTime && recipe.cookTime ? { cookTime: recipe.cookTime } : {}),
    added: (filled.ingredients ?? []).flatMap((place) => {
      const found = read[place] && byId.get(read[place].id);
      if (!found) return [];
      const links = recipe.steps.flatMap((step, index) =>
        (step.ingredients ?? []).filter((link) => link.ingredientId === found.item.id).map((link) => ({ step: index, link })),
      );
      return [{ index: found.index, ingredient: found.item, links }];
    }),
    amounts: (filled.amounts ?? []).flatMap(({ ingredient: place, was }) => {
      const found = read[place] && byId.get(read[place].id);
      if (!found) return [];
      const { amountMax: _max, ...rest } = found.item;
      return [{ filled: found.item, was: { ...rest, ...parseIngredientLine(was) } }];
    }),
  };
  return fillCount(fills) ? fills : null;
}

/**
 * The draft's steps with the ingredients each uses: as the model read them, when it did, or else those its text
 * mentions, linked the way the form links them while typing. The form takes what an opened recipe's steps mention as
 * seen and links nothing by itself, so an import does it here.
 */
function stepsWithIngredients(draft: ImportedDraft, ingredients: Ingredient[]): Step[] {
  const fromModel = draft.stepIngredients;
  const links: StepLinks = [];
  return draft.steps.map((text, index) => {
    const used = fromModel
      ? (fromModel[index] ?? []).flatMap((place) => (ingredients[place] ? [ingredients[place].id] : []))
      : [...clearlyMentioned(text, ingredients, usedBefore(links, index))];
    const step: Step = used.length ? { text, ingredients: used.map((ingredientId) => ({ ingredientId })) } : { text };
    links.push(step.ingredients);
    return step;
  });
}

// The draft waits here while the app moves from the import screen to the form. Only in memory: a reload of the form
// starts empty, which is fine because nothing was saved yet.
// `photos` is how many photos a recipe was read from, `text` whether it was read from a pasted or shared text; both
// missing for a link. `fills` is what the model filled in; `queued` the offline link it came from, taken off the list once saved.
type PendingImport = { recipe: RecipeInput; photo: { uri: string } | null; photos?: number; text?: boolean; pdf?: boolean; fills?: Fills | null; queued?: string };
let pending: PendingImport | null = null;

export function setPendingImport(value: PendingImport) {
  pending = value;
}

export function readPendingImport(): PendingImport | null {
  return pending;
}

export function clearPendingImport() {
  pending = null;
}

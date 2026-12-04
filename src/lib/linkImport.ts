// The app's side of importing a recipe from a link: asks the server (src/app/import+api.ts) and turns what comes back
// into a recipe the form can open as a draft.
import * as Crypto from 'expo-crypto';

import type { Ingredient, RecipeInput, Step } from '@/types/recipe';

import { sessionHeaders } from './account';
import { parseIngredientLine } from './ingredient';
import { mergeDuplicates } from './ingredientGroups';
import { clearlyMentioned, usedBefore, type StepLinks } from './stepIngredients';
import type { ImportedDraft } from './recipeImport/jsonLd';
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

export async function requestImport(url: string): Promise<LinkImportResult> {
  let response: Response;
  try {
    response = await fetch('/import', {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...(await sessionHeaders()) },
      body: JSON.stringify({ url }),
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

/** The site's name as people say it: "www.example.com" is "example.com". */
export function siteName(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

/**
 * An imported recipe as the form's starting values: ingredients split into amount, unit and name, each with an id.
 * `sourceUrl` is the page it came from; a recipe read from photos has none.
 */
export function recipeFromDraft(draft: ImportedDraft, sourceUrl: string | null): RecipeInput {
  const read = draft.ingredients.map((line, index) => {
    const group = draft.ingredientGroups?.[index];
    return { id: Crypto.randomUUID(), ...parseIngredientLine(line), ...(group ? { group } : {}) };
  });
  // An ingredient listed twice in the same group is one line, each step keeping its part of it
  const { ingredients, steps } = mergeDuplicates(read, stepsWithIngredients(draft, read));
  return {
    title: draft.title,
    description: draft.description,
    servings: draft.servings ?? fallbackServings,
    prepTime: draft.prepTime,
    cookTime: draft.cookTime,
    ingredients,
    steps,
    imagePath: null,
    sourceNote: sourceUrl ? siteName(sourceUrl) : null,
    sourceUrl,
    tags: [],
    notes: null,
    rating: null,
  };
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
// `photos` is how many photos a recipe was read from; missing for a link.
type PendingImport = { recipe: RecipeInput; photo: { uri: string } | null; photos?: number };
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

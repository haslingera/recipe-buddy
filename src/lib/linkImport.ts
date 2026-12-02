// The app's side of importing a recipe from a link: asks the server (src/app/import+api.ts) and turns what comes back
// into a recipe the form can open as a draft.
import * as Crypto from 'expo-crypto';

import type { RecipeInput } from '@/types/recipe';

import { parseIngredientLine } from './ingredient';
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
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ url }),
    });
  } catch {
    return { error: 'offline' };
  }
  try {
    const body = (await response.json()) as Partial<{ draft: ImportedDraft; sourceUrl: string; error: ImportError }>;
    if (body.draft && body.sourceUrl) return { draft: body.draft, sourceUrl: body.sourceUrl };
    if (body.error) return { error: body.error };
  } catch {
    // Not our answer, e.g. a hosting error page
  }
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

/** An imported recipe as the form's starting values: ingredients split into amount, unit and name, each with an id. */
export function recipeFromDraft(draft: ImportedDraft, sourceUrl: string): RecipeInput {
  return {
    title: draft.title,
    description: draft.description,
    servings: draft.servings ?? fallbackServings,
    prepTime: draft.prepTime,
    cookTime: draft.cookTime,
    ingredients: draft.ingredients.map((line) => ({ id: Crypto.randomUUID(), ...parseIngredientLine(line) })),
    steps: draft.steps.map((text) => ({ text })),
    imagePath: null,
    sourceNote: siteName(sourceUrl),
    sourceUrl,
    tags: [],
  };
}

// The draft waits here while the app moves from the import screen to the form. Only in memory: a reload of the form
// starts empty, which is fine because nothing was saved yet.
type PendingImport = { recipe: RecipeInput; photo: { uri: string } | null };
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

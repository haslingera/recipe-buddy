import type { Recipe } from '@/types/recipe';

// The recipes as the storage last handed them out (`list` and `get`, as stored, before any translation), by id
const read = new Map<string, Recipe>();

/** Notes recipes the storage just read, so a page can start from them. */
export function rememberRead(recipes: Recipe | Recipe[] | null): void {
  if (!recipes) return;
  for (const recipe of Array.isArray(recipes) ? recipes : [recipes]) read.set(recipe.id, recipe);
}

/**
 * A recipe as the storage last read it in this session, or undefined. A page opened from a list draws with it at once
 * (the list read it a moment ago) and reads it again: the storage is asynchronous, and waiting for it showed a bare
 * page for the first frames. It is what was stored, never a translation, so saving from it changes nothing else.
 */
export function lastRead(id: string): Recipe | undefined {
  return read.get(id);
}

// The app's side of importing a file of recipes and of exporting them all: turns what `read.ts` found into recipes,
// stores them with their photos, and packs every recipe into one file (`write.ts`).
import type { RecipeRepository } from '@/db';
import type { Recipe, RecipeInput } from '@/types/recipe';

import { importPhoto } from '../importPhoto';
import { recipeFromDraft } from '../linkImport';
import { addTags } from '../tags';
import { coverFromBytes, releaseCover, saveExport } from './files';
import { sourceUrlOf, titleOf, type FileRecipe } from './read';
import { exportArchive, exportFileName } from './write';

/** How many recipes an account holds (supabase/migrations: `save_recipe`). More stay only on the device. */
export const accountRecipeLimit = 2000;

/** The recipe to store. `nutritionLabel` heads the other app's nutrition facts, which are kept in the notes. */
export function recipeFromFile(found: FileRecipe, nutritionLabel: string): RecipeInput {
  if (found.exact) return found.exact;
  const { draft } = found;
  // Another app's nutrition is text for the notes, not figures this app reads
  const recipe = recipeFromDraft({ ...draft, nutrition: undefined }, draft.sourceUrl);
  const notes = [draft.notes, draft.nutrition ? `${nutritionLabel}\n${draft.nutrition}` : null].filter(Boolean).join('\n\n');
  return {
    ...recipe,
    sourceNote: draft.sourceNote ?? draft.sourceUrl,
    tags: draft.tags.reduce(addTags, [] as string[]),
    notes: notes || null,
    rating: draft.rating,
  };
}

const key = (title: string, sourceUrl: string | null) => `${title.trim().toLocaleLowerCase()}\n${sourceUrl ?? ''}`;

/** Which of the found recipes are here already (the same title and source), by their place in `found`. */
export function alreadyHere(found: FileRecipe[], existing: Pick<Recipe, 'title' | 'sourceUrl'>[]): Set<number> {
  const known = new Set(existing.map((recipe) => key(recipe.title, recipe.sourceUrl)));
  const here = new Set<number>();
  found.forEach((recipe, index) => {
    if (known.has(key(titleOf(recipe), sourceUrlOf(recipe)))) here.add(index);
  });
  return here;
}

/**
 * Stores one found recipe with its photo, when it has one that can be read, in a collection (null while signed out).
 * Returns its id.
 */
export async function storeFileRecipe(
  repository: RecipeRepository,
  found: FileRecipe,
  nutritionLabel: string,
  collectionId: string | null,
): Promise<string> {
  const recipe = recipeFromFile(found, nutritionLabel);
  const imageUrl = found.draft?.imageUrl ?? null;
  const cover = found.photo ? await coverFromBytes(found.photo) : imageUrl ? await importPhoto(imageUrl) : null;
  let imagePath: string | null = null;
  if (cover) {
    try {
      imagePath = await repository.savePhoto(cover);
    } catch {
      // The recipe comes without its photo rather than not at all
    } finally {
      releaseCover(cover);
    }
  }
  return repository.create({ ...recipe, imagePath }, collectionId);
}

/**
 * Packs every recipe with its photo into one file and hands it over (a download on the web, the share sheet on a phone).
 * `onProgress` hears how many recipes are packed.
 */
export async function exportRecipes(
  repository: RecipeRepository,
  onProgress: (done: number, total: number) => void,
): Promise<{ name: string | null; result: 'saved' | 'shared' | null }> {
  const recipes = await repository.list();
  if (recipes.length === 0) return { name: null, result: null };
  const photos = new Map<string, Uint8Array>();
  for (const [index, recipe] of recipes.entries()) {
    onProgress(index, recipes.length);
    if (recipe.imagePath) {
      const bytes = await repository.sync.photoBytes(recipe.imagePath).catch(() => null);
      if (bytes) photos.set(recipe.imagePath, bytes);
    }
  }
  onProgress(recipes.length, recipes.length);
  const now = new Date();
  const name = exportFileName(now);
  // Oldest first, so the file reads like the collection grew
  const result = await saveExport(name, exportArchive([...recipes].reverse(), photos, now.toISOString()));
  return { name, result };
}

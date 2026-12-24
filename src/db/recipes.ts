import * as Crypto from 'expo-crypto';
import type { SQLiteDatabase } from 'expo-sqlite';

import type { TagChange } from '@/lib/tags';
import type { Recipe, RecipeInput } from '@/types/recipe';

import type { SyncRecipe } from './repository';

type RecipeRow = {
  id: string;
  title: string;
  description: string | null;
  servings: number | null;
  prep_time: number | null;
  cook_time: number | null;
  ingredients: string;
  steps: string;
  image_path: string | null;
  source_note: string | null;
  source_url: string | null;
  tags: string;
  notes: string | null;
  rating: number | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
  changed: number;
  on_account: number;
  collection_id: string | null;
  added_by: string | null;
  cookbook_ids: string;
  language: string | null;
  translations: string | null;
  nutrition: string | null;
};

function toRecipe(row: RecipeRow): Recipe {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    servings: row.servings,
    prepTime: row.prep_time,
    cookTime: row.cook_time,
    ingredients: JSON.parse(row.ingredients),
    steps: JSON.parse(row.steps),
    imagePath: row.image_path,
    sourceNote: row.source_note,
    sourceUrl: row.source_url,
    tags: JSON.parse(row.tags),
    notes: row.notes,
    rating: row.rating,
    collectionId: row.collection_id,
    addedBy: row.added_by,
    cookbookIds: JSON.parse(row.cookbook_ids ?? '[]'),
    language: row.language ?? null,
    translations: JSON.parse(row.translations ?? '{}'),
    nutrition: row.nutrition ? JSON.parse(row.nutrition) : null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function toParams(input: RecipeInput) {
  return {
    $title: input.title,
    $description: input.description,
    $servings: input.servings,
    $prep_time: input.prepTime,
    $cook_time: input.cookTime,
    $ingredients: JSON.stringify(input.ingredients),
    $steps: JSON.stringify(input.steps),
    $image_path: input.imagePath,
    $source_note: input.sourceNote,
    $source_url: input.sourceUrl,
    $tags: JSON.stringify(input.tags),
    $notes: input.notes,
    $rating: input.rating,
    $language: input.language,
    $translations: JSON.stringify(input.translations ?? {}),
    $nutrition: input.nutrition ? JSON.stringify(input.nutrition) : null,
  };
}

/** `known` gives a recipe already read at this version, which saves parsing its row again. */
export async function listRecipes(
  db: SQLiteDatabase,
  known: (id: string, version: Pick<Recipe, 'updatedAt' | 'collectionId' | 'addedBy'>) => Recipe | undefined,
): Promise<Recipe[]> {
  const rows = await db.getAllAsync<RecipeRow>(
    'SELECT * FROM recipes WHERE deleted_at IS NULL ORDER BY updated_at DESC',
  );
  return rows.map(
    (row) => known(row.id, { updatedAt: row.updated_at, collectionId: row.collection_id, addedBy: row.added_by }) ?? toRecipe(row),
  );
}

export async function getRecipe(db: SQLiteDatabase, id: string): Promise<Recipe | null> {
  const row = await db.getFirstAsync<RecipeRow>('SELECT * FROM recipes WHERE id = ? AND deleted_at IS NULL', id);
  return row ? toRecipe(row) : null;
}

export async function createRecipe(db: SQLiteDatabase, input: RecipeInput, collectionId: string | null): Promise<string> {
  const id = Crypto.randomUUID();
  const now = new Date().toISOString();
  await db.runAsync(
    `INSERT INTO recipes (id, title, description, servings, prep_time, cook_time, ingredients, steps,
       image_path, source_note, source_url, tags, notes, rating, language, translations, nutrition, created_at, updated_at, changed, on_account, collection_id)
     VALUES ($id, $title, $description, $servings, $prep_time, $cook_time, $ingredients, $steps,
       $image_path, $source_note, $source_url, $tags, $notes, $rating, $language, $translations, $nutrition, $now, $now, 1, 0, $collection_id)`,
    { ...toParams(input), $id: id, $now: now, $collection_id: collectionId },
  );
  return id;
}

export async function moveRecipe(db: SQLiteDatabase, id: string, collectionId: string) {
  await db.runAsync(
    // Its cookbooks belong to the collection it leaves
    "UPDATE recipes SET collection_id = ?, cookbook_ids = '[]', updated_at = ?, changed = 1 WHERE id = ? AND deleted_at IS NULL",
    collectionId,
    new Date().toISOString(),
    id,
  );
}

export async function updateRecipe(db: SQLiteDatabase, id: string, input: RecipeInput) {
  await db.runAsync(
    `UPDATE recipes SET title = $title, description = $description, servings = $servings,
       prep_time = $prep_time, cook_time = $cook_time, ingredients = $ingredients, steps = $steps,
       image_path = $image_path, source_note = $source_note, source_url = $source_url, tags = $tags, notes = $notes, rating = $rating,
       language = $language, translations = $translations, nutrition = $nutrition, updated_at = $now, changed = 1
     WHERE id = $id AND deleted_at IS NULL`,
    { ...toParams(input), $id: id, $now: new Date().toISOString() },
  );
}

/**
 * Stores the cookbooks a recipe is in. One millisecond later than it was, like a translation, so sync passes it on
 * without moving the recipe in the list: putting it in a cookbook doesn't change the recipe.
 */
export async function setRecipeCookbooks(db: SQLiteDatabase, id: string, cookbookIds: string[]) {
  const before = await db.getFirstAsync<{ updated_at: string }>('SELECT updated_at FROM recipes WHERE id = ? AND deleted_at IS NULL', id);
  if (!before) return;
  await db.runAsync(
    'UPDATE recipes SET cookbook_ids = ?, updated_at = ?, changed = 1 WHERE id = ? AND deleted_at IS NULL',
    JSON.stringify(cookbookIds),
    new Date(Date.parse(before.updated_at) + 1).toISOString(),
    id,
  );
}

/**
 * Stores the person's own notes or rating, whichever is given. One millisecond later than it was, like its cookbooks,
 * so sync passes it on without moving the recipe in the list.
 */
export async function setRecipeMine(db: SQLiteDatabase, id: string, mine: Partial<Pick<Recipe, 'notes' | 'rating'>>) {
  await db.withTransactionAsync(async () => {
    const before = await db.getFirstAsync<Pick<RecipeRow, 'notes' | 'rating' | 'updated_at'>>(
      'SELECT notes, rating, updated_at FROM recipes WHERE id = ? AND deleted_at IS NULL',
      id,
    );
    if (!before) return;
    const { notes, rating } = { ...before, ...mine };
    await db.runAsync(
      'UPDATE recipes SET notes = ?, rating = ?, updated_at = ?, changed = 1 WHERE id = ? AND deleted_at IS NULL',
      notes,
      rating,
      new Date(Date.parse(before.updated_at) + 1).toISOString(),
      id,
    );
  });
}

/**
 * Stores what a translation found (the recipe's language, its translations), only if the recipe is still the version
 * it was made from. One millisecond later, so sync passes it on, without moving the recipe in the list.
 */
export async function setRecipeTranslations(
  db: SQLiteDatabase,
  id: string,
  basedOn: string,
  language: string | null,
  translations: Recipe['translations'],
): Promise<boolean> {
  const result = await db.runAsync(
    'UPDATE recipes SET language = ?, translations = ?, updated_at = ?, changed = 1 WHERE id = ? AND updated_at = ? AND deleted_at IS NULL',
    language,
    JSON.stringify(translations),
    new Date(Date.parse(basedOn) + 1).toISOString(),
    id,
    basedOn,
  );
  return result.changes > 0;
}

/**
 * Stores a recipe's tags (and its translations, whose card follows them) after a tag was changed on every recipe, only
 * if the recipe is still the version it was read at. One millisecond later, like a translation, so sync passes it on
 * without moving the recipe in the list.
 */
export async function setRecipeTags(db: SQLiteDatabase, changes: TagChange[]): Promise<string[]> {
  const stored: string[] = [];
  if (!changes.length) return stored;
  await db.withTransactionAsync(async () => {
    for (const { id, basedOn, tags, translations } of changes) {
      const result = await db.runAsync(
        'UPDATE recipes SET tags = ?, translations = ?, updated_at = ?, changed = 1 WHERE id = ? AND updated_at = ? AND deleted_at IS NULL',
        JSON.stringify(tags),
        JSON.stringify(translations),
        new Date(Date.parse(basedOn) + 1).toISOString(),
        id,
        basedOn,
      );
      if (result.changes > 0) stored.push(id);
    }
  });
  return stored;
}

/**
 * Stores a recipe's nutrition, only if the recipe is still the version it was worked out for. One millisecond later,
 * like a translation, so sync passes it on without moving the recipe in the list.
 */
export async function setRecipeNutrition(db: SQLiteDatabase, id: string, basedOn: string, nutrition: Recipe['nutrition']): Promise<boolean> {
  const result = await db.runAsync(
    'UPDATE recipes SET nutrition = ?, updated_at = ?, changed = 1 WHERE id = ? AND updated_at = ? AND deleted_at IS NULL',
    nutrition ? JSON.stringify(nutrition) : null,
    new Date(Date.parse(basedOn) + 1).toISOString(),
    id,
    basedOn,
  );
  return result.changes > 0;
}

/** The recipes that are in a cookbook. */
export async function recipesInCookbook(db: SQLiteDatabase, cookbookId: string): Promise<Recipe[]> {
  // The ids are quoted in the JSON, so a plain text search finds exactly this one
  const rows = await db.getAllAsync<RecipeRow>(
    'SELECT * FROM recipes WHERE deleted_at IS NULL AND cookbook_ids LIKE ?',
    `%"${cookbookId}"%`,
  );
  return rows.map(toRecipe);
}

/** A recipe the account has stays as a delete mark (without its contents) until sync passes the delete on. */
export async function deleteRecipe(db: SQLiteDatabase, id: string) {
  const now = new Date().toISOString();
  await db.runAsync(
    `UPDATE recipes SET deleted_at = $now, updated_at = $now, changed = 1, image_path = NULL,
       description = NULL, ingredients = '[]', steps = '[]', tags = '[]', source_note = NULL, source_url = NULL, notes = NULL, rating = NULL,
       cookbook_ids = '[]', translations = '{}', nutrition = NULL
     WHERE id = $id AND on_account = 1`,
    { $id: id, $now: now },
  );
  await db.runAsync('DELETE FROM recipes WHERE id = ? AND on_account = 0', id);
}

// Sync bookkeeping (see SyncStore in repository.ts)

function toSyncRecipe(row: RecipeRow): SyncRecipe {
  return { ...toRecipe(row), deletedAt: row.deleted_at };
}

export async function changedRecipes(db: SQLiteDatabase): Promise<SyncRecipe[]> {
  const rows = await db.getAllAsync<RecipeRow>('SELECT * FROM recipes WHERE changed = 1 ORDER BY updated_at');
  return rows.map(toSyncRecipe);
}

export async function markUploaded(db: SQLiteDatabase, id: string, updatedAt: string) {
  await db.runAsync('DELETE FROM recipes WHERE id = ? AND updated_at = ? AND deleted_at IS NOT NULL', id, updatedAt);
  await db.runAsync('UPDATE recipes SET changed = 0, on_account = 1 WHERE id = ? AND updated_at = ?', id, updatedAt);
}

/** The row as it is now, delete marks included, so `applyRemote` can compare and clean up. */
export async function getRow(db: SQLiteDatabase, id: string): Promise<SyncRecipe & { changed: boolean } | null> {
  const row = await db.getFirstAsync<RecipeRow>('SELECT * FROM recipes WHERE id = ?', id);
  return row ? { ...toSyncRecipe(row), changed: row.changed === 1 } : null;
}

export async function writeRemote(db: SQLiteDatabase, recipe: SyncRecipe) {
  if (recipe.deletedAt) {
    await db.runAsync('DELETE FROM recipes WHERE id = ?', recipe.id);
    return;
  }
  await db.runAsync(
    `INSERT OR REPLACE INTO recipes (id, title, description, servings, prep_time, cook_time, ingredients, steps,
       image_path, source_note, source_url, tags, notes, rating, language, translations, nutrition, created_at, updated_at, deleted_at, changed,
       on_account, collection_id, added_by, cookbook_ids)
     VALUES ($id, $title, $description, $servings, $prep_time, $cook_time, $ingredients, $steps,
       $image_path, $source_note, $source_url, $tags, $notes, $rating, $language, $translations, $nutrition, $created_at, $updated_at, NULL, 0,
       1, $collection_id, $added_by, $cookbook_ids)`,
    {
      ...toParams(recipe),
      $id: recipe.id,
      $created_at: recipe.createdAt,
      $updated_at: recipe.updatedAt,
      $collection_id: recipe.collectionId,
      $added_by: recipe.addedBy,
      $cookbook_ids: JSON.stringify(recipe.cookbookIds ?? []),
    },
  );
}

/** See `SyncStore.adopt`. */
export async function adoptRecipes(db: SQLiteDatabase, defaultId: string, known: string[]): Promise<number> {
  let moved = 0;
  await db.withTransactionAsync(async () => {
    await db.runAsync('UPDATE recipes SET collection_id = ? WHERE changed = 1 AND collection_id IS NULL', defaultId);
    const strangers = (
      await db.getAllAsync<RecipeRow>('SELECT * FROM recipes WHERE changed = 1 AND collection_id IS NOT NULL')
    ).filter((row) => !known.includes(row.collection_id!));
    moved = strangers.length;
    for (const row of strangers) {
      await db.runAsync('DELETE FROM recipes WHERE id = ?', row.id);
      if (row.deleted_at) continue;
      await db.runAsync(
        `INSERT INTO recipes (id, title, description, servings, prep_time, cook_time, ingredients, steps,
           image_path, source_note, source_url, tags, notes, rating, language, translations, nutrition, created_at, updated_at,
           changed, on_account, collection_id, cookbook_ids)
         VALUES ($id, $title, $description, $servings, $prep_time, $cook_time, $ingredients, $steps,
           $image_path, $source_note, $source_url, $tags, $notes, $rating, $language, $translations, $nutrition, $created_at, $updated_at,
           1, 0, $collection_id, $cookbook_ids)`,
        {
          ...toParams(toRecipe(row)),
          $id: Crypto.randomUUID(),
          $created_at: row.created_at,
          $updated_at: row.updated_at,
          $collection_id: defaultId,
          $cookbook_ids: row.cookbook_ids ?? '[]',
        },
      );
    }
  });
  return moved;
}

/** See `SyncStore.dropOutside`. Returns the recipes that went. */
export async function dropOutside(db: SQLiteDatabase, known: string[]): Promise<Recipe[]> {
  const gone = (
    await db.getAllAsync<RecipeRow>('SELECT * FROM recipes WHERE changed = 0 AND collection_id IS NOT NULL')
  ).filter((row) => !known.includes(row.collection_id!));
  for (const row of gone) await db.runAsync('DELETE FROM recipes WHERE id = ?', row.id);
  return gone.map(toRecipe);
}

export async function forgetAccount(db: SQLiteDatabase) {
  await db.execAsync(`
    DELETE FROM recipes WHERE deleted_at IS NOT NULL;
    UPDATE recipes SET changed = 1, on_account = 0;
  `);
}

import * as Crypto from 'expo-crypto';
import type { SQLiteDatabase } from 'expo-sqlite';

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
  };
}

export async function listRecipes(db: SQLiteDatabase): Promise<Recipe[]> {
  const rows = await db.getAllAsync<RecipeRow>(
    'SELECT * FROM recipes WHERE deleted_at IS NULL ORDER BY updated_at DESC',
  );
  return rows.map(toRecipe);
}

export async function getRecipe(db: SQLiteDatabase, id: string): Promise<Recipe | null> {
  const row = await db.getFirstAsync<RecipeRow>('SELECT * FROM recipes WHERE id = ? AND deleted_at IS NULL', id);
  return row ? toRecipe(row) : null;
}

export async function createRecipe(db: SQLiteDatabase, input: RecipeInput): Promise<string> {
  const id = Crypto.randomUUID();
  const now = new Date().toISOString();
  await db.runAsync(
    `INSERT INTO recipes (id, title, description, servings, prep_time, cook_time, ingredients, steps,
       image_path, source_note, source_url, tags, notes, rating, created_at, updated_at, changed, on_account)
     VALUES ($id, $title, $description, $servings, $prep_time, $cook_time, $ingredients, $steps,
       $image_path, $source_note, $source_url, $tags, $notes, $rating, $now, $now, 1, 0)`,
    { ...toParams(input), $id: id, $now: now },
  );
  return id;
}

export async function updateRecipe(db: SQLiteDatabase, id: string, input: RecipeInput) {
  await db.runAsync(
    `UPDATE recipes SET title = $title, description = $description, servings = $servings,
       prep_time = $prep_time, cook_time = $cook_time, ingredients = $ingredients, steps = $steps,
       image_path = $image_path, source_note = $source_note, source_url = $source_url, tags = $tags, notes = $notes, rating = $rating,
       updated_at = $now, changed = 1
     WHERE id = $id AND deleted_at IS NULL`,
    { ...toParams(input), $id: id, $now: new Date().toISOString() },
  );
}

/** A recipe the account has stays as a delete mark (without its contents) until sync passes the delete on. */
export async function deleteRecipe(db: SQLiteDatabase, id: string) {
  const now = new Date().toISOString();
  await db.runAsync(
    `UPDATE recipes SET deleted_at = $now, updated_at = $now, changed = 1, image_path = NULL,
       description = NULL, ingredients = '[]', steps = '[]', tags = '[]', source_note = NULL, source_url = NULL, notes = NULL, rating = NULL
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
       image_path, source_note, source_url, tags, notes, rating, created_at, updated_at, deleted_at, changed, on_account)
     VALUES ($id, $title, $description, $servings, $prep_time, $cook_time, $ingredients, $steps,
       $image_path, $source_note, $source_url, $tags, $notes, $rating, $created_at, $updated_at, NULL, 0, 1)`,
    { ...toParams(recipe), $id: recipe.id, $created_at: recipe.createdAt, $updated_at: recipe.updatedAt },
  );
}

export async function forgetAccount(db: SQLiteDatabase) {
  await db.execAsync(`
    DELETE FROM recipes WHERE deleted_at IS NOT NULL;
    UPDATE recipes SET changed = 1, on_account = 0;
  `);
}

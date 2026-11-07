import * as Crypto from 'expo-crypto';
import type { SQLiteDatabase } from 'expo-sqlite';

import type { Recipe, RecipeInput } from '@/types/recipe';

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
  created_at: string;
  updated_at: string;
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
  };
}

export async function listRecipes(db: SQLiteDatabase): Promise<Recipe[]> {
  const rows = await db.getAllAsync<RecipeRow>('SELECT * FROM recipes ORDER BY updated_at DESC');
  return rows.map(toRecipe);
}

export async function getRecipe(db: SQLiteDatabase, id: string): Promise<Recipe | null> {
  const row = await db.getFirstAsync<RecipeRow>('SELECT * FROM recipes WHERE id = ?', id);
  return row ? toRecipe(row) : null;
}

export async function createRecipe(db: SQLiteDatabase, input: RecipeInput): Promise<string> {
  const id = Crypto.randomUUID();
  const now = new Date().toISOString();
  await db.runAsync(
    `INSERT INTO recipes (id, title, description, servings, prep_time, cook_time, ingredients, steps,
       image_path, source_note, source_url, tags, created_at, updated_at)
     VALUES ($id, $title, $description, $servings, $prep_time, $cook_time, $ingredients, $steps,
       $image_path, $source_note, $source_url, $tags, $now, $now)`,
    { ...toParams(input), $id: id, $now: now },
  );
  return id;
}

export async function updateRecipe(db: SQLiteDatabase, id: string, input: RecipeInput) {
  await db.runAsync(
    `UPDATE recipes SET title = $title, description = $description, servings = $servings,
       prep_time = $prep_time, cook_time = $cook_time, ingredients = $ingredients, steps = $steps,
       image_path = $image_path, source_note = $source_note, source_url = $source_url, tags = $tags,
       updated_at = $now
     WHERE id = $id`,
    { ...toParams(input), $id: id, $now: new Date().toISOString() },
  );
}

export async function deleteRecipe(db: SQLiteDatabase, id: string) {
  await db.runAsync('DELETE FROM recipes WHERE id = ?', id);
}

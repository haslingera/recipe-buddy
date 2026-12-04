import { type SQLiteDatabase, SQLiteProvider, useSQLiteContext } from 'expo-sqlite';
import { useMemo, type ReactNode } from 'react';

import { migrateDb } from './migrations';
import { hasPhoto, photoBytes, photoUrl, removePhoto, savePhoto, storePhoto } from './photos';
import {
  adoptRecipes,
  changedRecipes,
  createRecipe,
  deleteRecipe,
  dropOutside,
  forgetAccount,
  getRecipe,
  getRow,
  listRecipes,
  markUploaded,
  moveRecipe,
  updateRecipe,
  writeRemote,
} from './recipes';
import type { RecipeRepository } from './repository';

export type { RecipeRepository, SyncRecipe, SyncStore } from './repository';

const listeners = new Set<() => void>();

function notify() {
  listeners.forEach((listener) => listener());
}

/** Removes a photo unless another recipe still uses it (copies made by the account share their photo). */
async function removeUnused(db: SQLiteDatabase, imagePath: string | null) {
  if (!imagePath) return;
  if (await db.getFirstAsync('SELECT 1 FROM recipes WHERE image_path = ? LIMIT 1', imagePath)) return;
  removePhoto(imagePath);
}

export function DatabaseProvider({ children }: { children: ReactNode }) {
  return (
    <SQLiteProvider databaseName="recipebuddy.db" onInit={migrateDb}>
      {children}
    </SQLiteProvider>
  );
}

export function useRecipeRepository(): RecipeRepository {
  const db = useSQLiteContext();

  return useMemo(
    () => ({
      list: () => listRecipes(db),
      get: (id) => getRecipe(db, id),
      create: async (input, collectionId) => {
        const id = await createRecipe(db, input, collectionId);
        notify();
        return id;
      },
      move: async (id, collectionId) => {
        await moveRecipe(db, id, collectionId);
        notify();
      },
      copy: async (id, collectionId) => {
        const recipe = await getRecipe(db, id);
        if (!recipe) return null;
        // Its own photo file, so deleting one of the two never takes the other's photo
        const photo = recipe.imagePath ? photoUrl(recipe.imagePath) : null;
        const imagePath = photo ? await savePhoto({ uri: photo }) : null;
        const copyId = await createRecipe(db, { ...recipe, imagePath }, collectionId);
        notify();
        return copyId;
      },
      update: async (id, input) => {
        const before = await getRecipe(db, id);
        await updateRecipe(db, id, input);
        if (before?.imagePath && before.imagePath !== input.imagePath) await removeUnused(db, before.imagePath);
        notify();
      },
      remove: async (id) => {
        const before = await getRecipe(db, id);
        await deleteRecipe(db, id);
        await removeUnused(db, before?.imagePath ?? null);
        notify();
      },
      savePhoto,
      photoUrl: async (imagePath) => photoUrl(imagePath),
      subscribe: (listener) => {
        listeners.add(listener);
        return () => {
          listeners.delete(listener);
        };
      },
      sync: {
        changed: () => changedRecipes(db),
        markUploaded: (id, updatedAt) => markUploaded(db, id, updatedAt),
        applyRemote: async (recipe) => {
          const local = await getRow(db, recipe.id);
          // A change on this device that is newer wins, and goes up with the next upload
          if (local?.changed && local.updatedAt >= recipe.updatedAt) return false;
          // Nothing new: this version is here already, or a delete of something this device never had
          if (
            local
              ? !local.changed && local.updatedAt === recipe.updatedAt && local.collectionId === recipe.collectionId &&
                local.addedBy === recipe.addedBy
              : recipe.deletedAt
          ) {
            return false;
          }
          await writeRemote(db, recipe);
          if (local?.imagePath && local.imagePath !== recipe.imagePath) await removeUnused(db, local.imagePath);
          notify();
          return true;
        },
        adopt: (defaultId, known) => adoptRecipes(db, defaultId, known),
        dropOutside: async (known) => {
          const gone = await dropOutside(db, known);
          for (const recipe of gone) await removeUnused(db, recipe.imagePath);
          if (gone.length) notify();
        },
        forgetAccount: async () => {
          await forgetAccount(db);
          notify();
        },
        photoBytes,
        hasPhoto: async (imagePath) => hasPhoto(imagePath),
        storePhoto,
      },
    }),
    [db],
  );
}

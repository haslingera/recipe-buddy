import { SQLiteProvider, useSQLiteContext } from 'expo-sqlite';
import { useMemo, type ReactNode } from 'react';

import { migrateDb } from './migrations';
import { hasPhoto, photoBytes, photoUrl, removePhoto, savePhoto, storePhoto } from './photos';
import {
  changedRecipes,
  createRecipe,
  deleteRecipe,
  forgetAccount,
  getRecipe,
  getRow,
  listRecipes,
  markUploaded,
  updateRecipe,
  writeRemote,
} from './recipes';
import type { RecipeRepository } from './repository';

export type { RecipeRepository, SyncRecipe, SyncStore } from './repository';

const listeners = new Set<() => void>();

function notify() {
  listeners.forEach((listener) => listener());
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
      create: async (input) => {
        const id = await createRecipe(db, input);
        notify();
        return id;
      },
      update: async (id, input) => {
        const before = await getRecipe(db, id);
        await updateRecipe(db, id, input);
        if (before?.imagePath && before.imagePath !== input.imagePath) removePhoto(before.imagePath);
        notify();
      },
      remove: async (id) => {
        const before = await getRecipe(db, id);
        await deleteRecipe(db, id);
        removePhoto(before?.imagePath ?? null);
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
          if (local ? !local.changed && local.updatedAt === recipe.updatedAt : recipe.deletedAt) return false;
          await writeRemote(db, recipe);
          if (local?.imagePath && local.imagePath !== recipe.imagePath) removePhoto(local.imagePath);
          notify();
          return true;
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

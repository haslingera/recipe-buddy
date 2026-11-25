import { SQLiteProvider, useSQLiteContext } from 'expo-sqlite';
import { useMemo, type ReactNode } from 'react';

import { migrateDb } from './migrations';
import { photoUrl, removePhoto, savePhoto } from './photos';
import { createRecipe, deleteRecipe, getRecipe, listRecipes, updateRecipe } from './recipes';
import type { RecipeRepository } from './repository';

export type { RecipeRepository } from './repository';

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
    }),
    [db],
  );
}

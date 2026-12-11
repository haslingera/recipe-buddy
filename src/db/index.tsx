import { type SQLiteDatabase, SQLiteProvider, useSQLiteContext } from 'expo-sqlite';
import { useMemo, type ReactNode } from 'react';

import {
  adoptCookbooks,
  applyRemoteCookbook,
  changedCookbooks,
  createCookbook,
  deleteCookbook,
  dropCookbooksOutside,
  forgetCookbooks,
  listCookbooks,
  markCookbookUploaded,
  updateCookbook,
} from './cookbooks';
import {
  addGroceries,
  adoptGroceries,
  applyRemoteGrocery,
  changedGroceries,
  dropGroceriesOutside,
  forgetGroceries,
  listGroceries,
  markGroceryUploaded,
  removeGroceries,
  restoreGroceries,
  editGroceries,
  tickGroceries,
} from './groceries';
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
  recipesInCookbook,
  setRecipeCookbooks,
  setRecipeTranslations,
  updateRecipe,
  writeRemote,
} from './recipes';
import type { RecipeRepository } from './repository';

export type { RecipeRepository, SyncGroceryItem, SyncRecipe, SyncStore } from './repository';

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
      setTranslations: async (id, basedOn, language, translations) => {
        const stored = await setRecipeTranslations(db, id, basedOn, language, translations);
        if (stored) notify();
        return stored;
      },
      setCookbooks: async (id, cookbookIds) => {
        await setRecipeCookbooks(db, id, cookbookIds);
        notify();
      },
      listCookbooks: () => listCookbooks(db),
      createCookbook: async (input, collectionId) => {
        const id = await createCookbook(db, input, collectionId);
        notify();
        return id;
      },
      updateCookbook: async (id, input) => {
        await updateCookbook(db, id, input);
        notify();
      },
      removeCookbook: async (id, withRecipes) => {
        for (const recipe of await recipesInCookbook(db, id)) {
          const others = recipe.cookbookIds.filter((other) => other !== id);
          if (withRecipes && others.length === 0) {
            await deleteRecipe(db, recipe.id);
            await removeUnused(db, recipe.imagePath);
          } else {
            await setRecipeCookbooks(db, recipe.id, others);
          }
        }
        await deleteCookbook(db, id);
        notify();
      },
      listGroceries: () => listGroceries(db),
      addGroceries: async (items, collectionId, place) => {
        const added = await addGroceries(db, items, collectionId, place);
        notify();
        return added;
      },
      tickGroceries: async (ids, ticked) => {
        await tickGroceries(db, ids, ticked);
        notify();
      },
      removeGroceries: async (ids) => {
        await removeGroceries(db, ids);
        notify();
      },
      editGroceries: async (ids, change) => {
        await editGroceries(db, ids, change);
        notify();
      },
      restoreGroceries: async (items) => {
        await restoreGroceries(db, items);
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
        adopt: async (defaultId, known) =>
          (await adoptCookbooks(db, defaultId, known)) + (await adoptRecipes(db, defaultId, known)),
        dropOutside: async (known) => {
          const gone = await dropOutside(db, known);
          for (const recipe of gone) await removeUnused(db, recipe.imagePath);
          const goneCookbooks = await dropCookbooksOutside(db, known);
          const goneGroceries = await dropGroceriesOutside(db, known);
          if (gone.length || goneCookbooks || goneGroceries) notify();
        },
        forgetAccount: async () => {
          await forgetAccount(db);
          await forgetCookbooks(db);
          await forgetGroceries(db);
          notify();
        },
        changedCookbooks: () => changedCookbooks(db),
        markCookbookUploaded: (id, updatedAt) => markCookbookUploaded(db, id, updatedAt),
        applyRemoteCookbook: async (cookbook) => {
          const taken = await applyRemoteCookbook(db, cookbook);
          if (taken) notify();
          return taken;
        },
        changedGroceries: () => changedGroceries(db),
        markGroceryUploaded: (id, updatedAt) => markGroceryUploaded(db, id, updatedAt),
        applyRemoteGrocery: async (item) => {
          const taken = await applyRemoteGrocery(db, item);
          if (taken) notify();
          return taken;
        },
        adoptGroceries: (listId, known) => adoptGroceries(db, listId, known),
        photoBytes,
        hasPhoto: async (imagePath) => hasPhoto(imagePath),
        storePhoto,
      },
    }),
    [db],
  );
}

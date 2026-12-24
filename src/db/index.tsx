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
import { rememberRead } from './lastRead';
import { migrateDb } from './migrations';
import { gathered, recipeList } from './recipeList';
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
  setRecipeMine,
  setRecipeTranslations,
  setRecipeNutrition,
  setRecipeTags,
  updateRecipe,
  writeRemote,
} from './recipes';
import type { RecipeRepository, RepositoryChange } from './repository';

export { lastRead } from './lastRead';
export type { RecipeRepository, RepositoryChange, SyncGroceryItem, SyncRecipe, SyncStore } from './repository';

// The one database's list of recipes, set as the app opens it
let recipes: ReturnType<typeof recipeList> | null = null;
let recipesOf: SQLiteDatabase | null = null;

function listOf(db: SQLiteDatabase) {
  if (!recipes || recipesOf !== db) {
    recipesOf = db;
    recipes = recipeList((known) => listRecipes(db, known));
  }
  return recipes;
}

// Each listener with the part it listens to (none: every change)
const listeners = new Map<() => void, RepositoryChange | undefined>();

/** Tells the listeners about a change to `part`, or to everything. */
function notify(part?: RepositoryChange) {
  if (part !== 'groceries') recipes?.forget();
  listeners.forEach((only, listener) => {
    if (!only || !part || only === part) listener();
  });
}

const fromAccount = gathered(notify);

/** A change from the account: the list is read again by whoever asks now, the screens hear of it with the next ones. */
function applied(part?: RepositoryChange) {
  if (part !== 'groceries') recipes?.forget();
  fromAccount.add(part);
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
      list: () => listOf(db).get(),
      get: async (id) => {
        const recipe = await getRecipe(db, id);
        rememberRead(recipe);
        return recipe;
      },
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
      setNutrition: async (id, basedOn, nutrition) => {
        const stored = await setRecipeNutrition(db, id, basedOn, nutrition);
        if (stored) notify();
        return stored;
      },
      setTags: async (changes) => {
        const stored = await setRecipeTags(db, changes);
        if (stored.length) notify();
        return stored;
      },
      setMine: async (id, mine) => {
        await setRecipeMine(db, id, mine);
        notify();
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
        notify('groceries');
        return added;
      },
      tickGroceries: async (ids, ticked, position) => {
        await tickGroceries(db, ids, ticked, position);
        notify('groceries');
      },
      removeGroceries: async (ids) => {
        await removeGroceries(db, ids);
        notify('groceries');
      },
      editGroceries: async (ids, change) => {
        await editGroceries(db, ids, change);
        notify('groceries');
      },
      restoreGroceries: async (items) => {
        await restoreGroceries(db, items);
        notify('groceries');
      },
      savePhoto,
      photoUrl: async (imagePath) => photoUrl(imagePath),
      subscribe: (listener, only) => {
        listeners.set(listener, only);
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
          applied();
          return true;
        },
        applied: fromAccount.flush,
        adopt: async (defaultId, known) => {
          const moved = (await adoptCookbooks(db, defaultId, known)) + (await adoptRecipes(db, defaultId, known));
          // A cookbook's new id is written into its recipes without a new `updatedAt`
          recipes?.forget(moved > 0);
          return moved;
        },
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
          if (taken) applied();
          return taken;
        },
        changedGroceries: () => changedGroceries(db),
        markGroceryUploaded: (id, updatedAt) => markGroceryUploaded(db, id, updatedAt),
        applyRemoteGrocery: async (item) => {
          const taken = await applyRemoteGrocery(db, item);
          if (taken) applied('groceries');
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

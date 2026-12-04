import { Dexie, type EntityTable } from 'dexie';
import * as Crypto from 'expo-crypto';
import type { ReactNode } from 'react';

import { profiled } from '@/lib/testProfile';
import type { Recipe, RecipeInput } from '@/types/recipe';

import type { PhotoFile, RecipeRepository, SyncRecipe } from './repository';

export type { RecipeRepository, SyncRecipe, SyncStore } from './repository';

// IndexedDB instead of SQLite on the web: SQLite's browser storage locks the file to one tab,
// IndexedDB works in any number of tabs at once.

type PhotoRecord = { id: string; blob: Blob };
/**
 * A recipe as stored, with the sync bookkeeping: `deletedAt` keeps a deleted recipe as a mark until the account has it
 * too, `changed` (1 or 0, as IndexedDB can't index booleans) says it needs uploading, `onAccount` that the account has
 * it (only those need a delete mark).
 */
type StoredRecipe = SyncRecipe & { changed: 0 | 1; onAccount: 0 | 1 };
type RecipeDatabase = Dexie & { recipes: EntityTable<StoredRecipe, 'id'>; images: EntityTable<PhotoRecord, 'id'> };

// Created lazily so static rendering at build time (Node, no IndexedDB) never touches them.
let database: RecipeDatabase | null = null;
let channel: BroadcastChannel | null = null;
const listeners = new Set<() => void>();

function getDatabase(): RecipeDatabase {
  if (!database) {
    database = new Dexie(profiled('recipebuddy')) as RecipeDatabase;
    // Schema changes: add a new version() with the changed stores and an upgrade(), never edit old ones.
    database.version(1).stores({ recipes: 'id, updatedAt' });
    // Cover photos, as image files. A recipe's `imagePath` is the id of its photo.
    database.version(2).stores({ recipes: 'id, updatedAt', images: 'id' });
    // Sync bookkeeping. Every recipe so far is only on this device.
    database
      .version(3)
      .stores({ recipes: 'id, updatedAt, changed', images: 'id' })
      .upgrade((transaction) =>
        transaction
          .table('recipes')
          .toCollection()
          .modify((recipe) => {
            recipe.deletedAt = null;
            recipe.changed = 1;
            recipe.onAccount = 0;
          }),
      );
    // The collection a recipe is in (phase 7). Null while it is on no account; sync fills it in.
    database
      .version(4)
      .stores({ recipes: 'id, updatedAt, changed', images: 'id' })
      .upgrade((transaction) =>
        transaction
          .table('recipes')
          .toCollection()
          .modify((recipe) => {
            recipe.collectionId ??= null;
          }),
      );
  }
  return database;
}

function getChannel(): BroadcastChannel | null {
  if (!channel && typeof BroadcastChannel !== 'undefined') {
    channel = new BroadcastChannel(profiled('recipebuddy-recipes'));
    channel.onmessage = () => listeners.forEach((listener) => listener());
  }
  return channel;
}

function notify() {
  listeners.forEach((listener) => listener());
  getChannel()?.postMessage('changed');
}

// Object URLs of photos already read, so a photo is read from the database once and then reused
const photoUrls = new Map<string, string>();

async function savePhoto(photo: PhotoFile): Promise<string> {
  const blob = await (await fetch(photo.uri)).blob();
  // Named like the photo files on iOS and Android, so a synced photo has the same name everywhere
  const id = `${Crypto.randomUUID()}.jpg`;
  await getDatabase().images.add({ id, blob });
  return id;
}

/** Removes a photo unless another recipe still uses it (copies made by the account share their photo). */
async function removePhoto(id: string | null) {
  if (!id) return;
  if (await getDatabase().recipes.filter((recipe) => recipe.imagePath === id).count()) return;
  await getDatabase().images.delete(id);
  const url = photoUrls.get(id);
  if (url) URL.revokeObjectURL(url);
  photoUrls.delete(id);
}

async function photoUrl(id: string): Promise<string | null> {
  const cached = photoUrls.get(id);
  if (cached) return cached;
  const record = await getDatabase().images.get(id);
  if (!record) return null;
  const url = URL.createObjectURL(record.blob);
  photoUrls.set(id, url);
  return url;
}

/** The recipe without the bookkeeping, as screens see it. */
function toRecipe({ deletedAt, changed, onAccount, ...recipe }: StoredRecipe): Recipe {
  return recipe;
}

function toSyncRecipe({ changed, onAccount, ...recipe }: StoredRecipe): SyncRecipe {
  return recipe;
}

async function getLive(id: string): Promise<StoredRecipe | null> {
  const recipe = await getDatabase().recipes.get(id);
  return recipe && !recipe.deletedAt ? recipe : null;
}

const repository: RecipeRepository = {
  list: async () =>
    (await getDatabase().recipes.orderBy('updatedAt').reverse().toArray())
      .filter((recipe) => !recipe.deletedAt)
      .map(toRecipe),
  get: async (id) => {
    const recipe = await getLive(id);
    return recipe ? toRecipe(recipe) : null;
  },
  create: async (input: RecipeInput, collectionId) => {
    const id = Crypto.randomUUID();
    const now = new Date().toISOString();
    await getDatabase().recipes.add({
      ...input,
      id,
      collectionId,
      addedBy: null,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
      changed: 1,
      onAccount: 0,
    });
    notify();
    return id;
  },
  move: async (id, collectionId) => {
    if (!(await getLive(id))) return;
    await getDatabase().recipes.update(id, { collectionId, updatedAt: new Date().toISOString(), changed: 1 });
    notify();
  },
  copy: async (id, collectionId) => {
    const recipe = await getLive(id);
    if (!recipe) return null;
    // Its own photo, so deleting one of the two never takes the other's photo
    const photo = recipe.imagePath ? await photoUrl(recipe.imagePath) : null;
    const imagePath = photo ? await savePhoto({ uri: photo }) : null;
    const copyId = Crypto.randomUUID();
    const now = new Date().toISOString();
    await getDatabase().recipes.add({
      ...toRecipe(recipe),
      id: copyId,
      imagePath,
      collectionId,
      addedBy: null,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
      changed: 1,
      onAccount: 0,
    });
    notify();
    return copyId;
  },
  update: async (id, input) => {
    const before = await getLive(id);
    if (!before) return;
    // Only the form's fields: the collection stays as it is
    const { collectionId, ...fields } = input as RecipeInput & { collectionId?: unknown };
    await getDatabase().recipes.update(id, { ...fields, updatedAt: new Date().toISOString(), changed: 1 });
    if (before.imagePath && before.imagePath !== input.imagePath) await removePhoto(before.imagePath);
    notify();
  },
  remove: async (id) => {
    const before = await getLive(id);
    if (!before) return;
    if (before.onAccount) {
      // The account has it: kept as a delete mark (without its contents) until sync passes the delete on
      const now = new Date().toISOString();
      await getDatabase().recipes.put({
        ...before,
        description: null,
        ingredients: [],
        steps: [],
        tags: [],
        imagePath: null,
        sourceNote: null,
        sourceUrl: null,
        notes: null,
        rating: null,
        deletedAt: now,
        updatedAt: now,
        changed: 1,
      });
    } else {
      await getDatabase().recipes.delete(id);
    }
    await removePhoto(before.imagePath);
    notify();
  },
  savePhoto,
  photoUrl,
  subscribe: (listener) => {
    getChannel();
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
  sync: {
    changed: async () => (await getDatabase().recipes.where('changed').equals(1).sortBy('updatedAt')).map(toSyncRecipe),
    markUploaded: async (id, updatedAt) => {
      const recipes = getDatabase().recipes;
      await getDatabase().transaction('rw', recipes, async () => {
        const recipe = await recipes.get(id);
        // Changed again since this version went up: stays changed
        if (!recipe || recipe.updatedAt !== updatedAt) return;
        if (recipe.deletedAt) await recipes.delete(id);
        else await recipes.update(id, { changed: 0, onAccount: 1 });
      });
    },
    applyRemote: async (recipe) => {
      const recipes = getDatabase().recipes;
      const local = await recipes.get(recipe.id);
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
      if (recipe.deletedAt) await recipes.delete(recipe.id);
      else await recipes.put({ ...recipe, deletedAt: null, changed: 0, onAccount: 1 });
      if (local?.imagePath && local.imagePath !== recipe.imagePath) await removePhoto(local.imagePath);
      notify();
      return true;
    },
    adopt: async (defaultId, known) => {
      const recipes = getDatabase().recipes;
      let moved = 0;
      await getDatabase().transaction('rw', recipes, async () => {
        for (const recipe of await recipes.where('changed').equals(1).toArray()) {
          if (recipe.collectionId === null) {
            await recipes.update(recipe.id, { collectionId: defaultId });
          } else if (!known.includes(recipe.collectionId)) {
            // From another account: a new recipe in this one's default collection, under a new id
            moved += 1;
            await recipes.delete(recipe.id);
            if (!recipe.deletedAt) await recipes.add({ ...recipe, id: Crypto.randomUUID(), collectionId: defaultId, addedBy: null, onAccount: 0 });
          }
        }
      });
      return moved;
    },
    dropOutside: async (known) => {
      const recipes = getDatabase().recipes;
      const gone = await recipes
        .filter((recipe) => !recipe.changed && recipe.collectionId !== null && !known.includes(recipe.collectionId))
        .toArray();
      if (!gone.length) return;
      await recipes.bulkDelete(gone.map((recipe) => recipe.id));
      for (const recipe of gone) await removePhoto(recipe.imagePath);
      notify();
    },
    forgetAccount: async () => {
      const recipes = getDatabase().recipes;
      await getDatabase().transaction('rw', recipes, async () => {
        await recipes.filter((recipe) => !!recipe.deletedAt).delete();
        await recipes.toCollection().modify({ changed: 1, onAccount: 0 });
      });
      notify();
    },
    photoBytes: async (imagePath) => {
      const record = await getDatabase().images.get(imagePath);
      return record ? new Uint8Array(await record.blob.arrayBuffer()) : null;
    },
    hasPhoto: async (imagePath) => (await getDatabase().images.where('id').equals(imagePath).count()) > 0,
    storePhoto: async (imagePath, bytes) => {
      await getDatabase().images.put({ id: imagePath, blob: new Blob([bytes as BlobPart], { type: 'image/jpeg' }) });
    },
  },
};

export function DatabaseProvider({ children }: { children: ReactNode }) {
  return children;
}

export function useRecipeRepository(): RecipeRepository {
  return repository;
}

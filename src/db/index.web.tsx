import type { Dexie as DexieDatabase, EntityTable } from 'dexie';
import * as Crypto from 'expo-crypto';
import type { ReactNode } from 'react';

import { addedTimes } from '@/lib/groceries';
import { profiled } from '@/lib/testProfile';
import type { Cookbook, GroceryItem, Recipe, RecipeInput } from '@/types/recipe';

import { rememberRead } from './lastRead';
import { gathered, recipeList } from './recipeList';
import type { PhotoFile, RecipeRepository, RepositoryChange, SyncCookbook, SyncGroceryItem, SyncRecipe } from './repository';

export { lastRead } from './lastRead';
export type { RecipeRepository, RepositoryChange, SyncGroceryItem, SyncRecipe, SyncStore } from './repository';

// IndexedDB instead of SQLite on the web: SQLite's browser storage locks the file to one tab,
// IndexedDB works in any number of tabs at once.

type PhotoRecord = { id: string; blob: Blob };
/**
 * A recipe as stored, with the sync bookkeeping: `deletedAt` keeps a deleted recipe as a mark until the account has it
 * too, `changed` (1 or 0, as IndexedDB can't index booleans) says it needs uploading, `onAccount` that the account has
 * it (only those need a delete mark).
 */
type StoredRecipe = SyncRecipe & { changed: 0 | 1; onAccount: 0 | 1 };
/** A cookbook as stored, with the same bookkeeping as a recipe. */
type StoredCookbook = SyncCookbook & { changed: 0 | 1; onAccount: 0 | 1 };
/** A grocery item as stored, with the same bookkeeping as a recipe. */
type StoredGrocery = SyncGroceryItem & { changed: 0 | 1; onAccount: 0 | 1 };
type RecipeDatabase = DexieDatabase & {
  recipes: EntityTable<StoredRecipe, 'id'>;
  images: EntityTable<PhotoRecord, 'id'>;
  cookbooks: EntityTable<StoredCookbook, 'id'>;
  groceries: EntityTable<StoredGrocery, 'id'>;
};

// Created lazily so static rendering at build time (Node, no IndexedDB) never touches them.
let database: RecipeDatabase | null = null;
let channel: BroadcastChannel | null = null;
// Each listener with the part it listens to (none: every change)
const listeners = new Map<() => void, RepositoryChange | undefined>();

function getDatabase(): RecipeDatabase {
  if (!database) {
    // Loaded here, never at the top of the file: Dexie opens a BroadcastChannel as soon as it loads, and Node keeps an
    // open channel forever. The dev server loads the app anew for every page it renders, so each page load would keep
    // a whole copy of the app in memory (about 140 MB) until the server runs out.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { Dexie } = require('dexie') as typeof import('dexie');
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
    // Cookbooks, and the ones each recipe is in
    database
      .version(5)
      .stores({ recipes: 'id, updatedAt, changed', images: 'id', cookbooks: 'id, changed' })
      .upgrade((transaction) =>
        transaction
          .table('recipes')
          .toCollection()
          .modify((recipe) => {
            recipe.cookbookIds ??= [];
          }),
      );
    // The grocery list
    database
      .version(6)
      .stores({ recipes: 'id, updatedAt, changed', images: 'id', cookbooks: 'id, changed', groceries: 'id, changed' });
    // Where a grocery item is in the list, so one can be written between two rows; until now, when it was added
    database
      .version(7)
      .stores({ recipes: 'id, updatedAt, changed', images: 'id', cookbooks: 'id, changed', groceries: 'id, changed' })
      .upgrade((transaction) =>
        transaction
          .table<StoredGrocery>('groceries')
          .toCollection()
          .modify((item) => {
            item.position ||= item.createdAt;
          }),
      );
  }
  return database;
}

const recipeRows = recipeList(async () =>
  (await getDatabase().recipes.orderBy('updatedAt').reverse().toArray()).filter((recipe) => !recipe.deletedAt).map(toRecipe),
);

function getChannel(): BroadcastChannel | null {
  if (!channel && typeof BroadcastChannel !== 'undefined') {
    channel = new BroadcastChannel(profiled('recipebuddy-recipes'));
    // What another tab changed: 'recipes' or 'groceries', or anything else for everything
    channel.onmessage = (event: MessageEvent) => tell(event.data === 'recipes' || event.data === 'groceries' ? event.data : undefined);
    // A tab the browser put to sleep may have missed what another one said
    document.addEventListener('visibilitychange', () => recipeRows.forget());
  }
  return channel;
}

function tell(part?: RepositoryChange) {
  if (part !== 'groceries') recipeRows.forget();
  listeners.forEach((only, listener) => {
    if (!only || !part || only === part) listener();
  });
}

/** Tells the listeners here and in other tabs about a change to `part`, or to everything. */
function notify(part?: RepositoryChange) {
  tell(part);
  getChannel()?.postMessage(part ?? 'changed');
}

const fromAccount = gathered(notify);

/** A change from the account: the list is read again by whoever asks now, the screens hear of it with the next ones. */
function applied(part?: RepositoryChange) {
  if (part !== 'groceries') recipeRows.forget();
  fromAccount.add(part);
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
  // Recipes stored before cookbooks or translations were added (or by another tab's older version) have none
  return {
    ...recipe,
    cookbookIds: recipe.cookbookIds ?? [],
    language: recipe.language ?? null,
    translations: recipe.translations ?? {},
    nutrition: recipe.nutrition ?? null,
  };
}

function toCookbook({ deletedAt, changed, onAccount, ...cookbook }: StoredCookbook): Cookbook {
  return cookbook;
}

function toGrocery({ deletedAt, changed, onAccount, ...item }: StoredGrocery): GroceryItem {
  // Stored before there were positions (and not yet through version 7): where it was, by when it was added
  return { ...item, position: item.position || item.createdAt };
}

function toSyncGrocery({ changed, onAccount, ...item }: StoredGrocery): SyncGroceryItem {
  return { ...item, position: item.position || item.createdAt };
}

function toSyncCookbook({ changed, onAccount, ...cookbook }: StoredCookbook): SyncCookbook {
  return cookbook;
}

/** Deletes a recipe: kept as a delete mark (without its contents) while the account has it. */
async function deleteRecipe(before: StoredRecipe) {
  if (before.onAccount) {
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
      cookbookIds: [],
      translations: {},
      nutrition: null,
      deletedAt: now,
      updatedAt: now,
      changed: 1,
    });
  } else {
    await getDatabase().recipes.delete(before.id);
  }
  await removePhoto(before.imagePath);
}

// One millisecond later than it was, so sync passes it on without moving the recipe in the list
async function setCookbooks(id: string, cookbookIds: string[]) {
  const before = await getLive(id);
  if (!before) return;
  await getDatabase().recipes.update(id, { cookbookIds, updatedAt: new Date(Date.parse(before.updatedAt) + 1).toISOString(), changed: 1 });
}

function toSyncRecipe({ changed, onAccount, ...recipe }: StoredRecipe): SyncRecipe {
  return { ...recipe, language: recipe.language ?? null, translations: recipe.translations ?? {}, nutrition: recipe.nutrition ?? null };
}

async function getLive(id: string): Promise<StoredRecipe | null> {
  const recipe = await getDatabase().recipes.get(id);
  return recipe && !recipe.deletedAt ? recipe : null;
}

const repository: RecipeRepository = {
  list: () => {
    // Listens to the other tabs from here on, as what they change makes the list an old one
    getChannel();
    return recipeRows.get();
  },
  get: async (id) => {
    const stored = await getLive(id);
    const recipe = stored ? toRecipe(stored) : null;
    rememberRead(recipe);
    return recipe;
  },
  create: async (input: RecipeInput, collectionId) => {
    const id = Crypto.randomUUID();
    const now = new Date().toISOString();
    await getDatabase().recipes.add({
      ...input,
      id,
      collectionId,
      addedBy: null,
      cookbookIds: [],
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
    // Its cookbooks belong to the collection it leaves
    await getDatabase().recipes.update(id, { collectionId, cookbookIds: [], updatedAt: new Date().toISOString(), changed: 1 });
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
      cookbookIds: [],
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
    // Only the form's fields: the collection and the cookbooks stay as they are
    const { collectionId, cookbookIds, ...fields } = input as RecipeInput & { collectionId?: unknown; cookbookIds?: unknown };
    await getDatabase().recipes.update(id, { ...fields, updatedAt: new Date().toISOString(), changed: 1 });
    if (before.imagePath && before.imagePath !== input.imagePath) await removePhoto(before.imagePath);
    notify();
  },
  remove: async (id) => {
    const before = await getLive(id);
    if (!before) return;
    await deleteRecipe(before);
    notify();
  },
  setTranslations: async (id, basedOn, language, translations) => {
    const recipes = getDatabase().recipes;
    const stored = await getDatabase().transaction('rw', recipes, async () => {
      const recipe = await recipes.get(id);
      if (!recipe || recipe.deletedAt || recipe.updatedAt !== basedOn) return false;
      // One millisecond later, so sync passes it on, without moving the recipe in the list
      await recipes.update(id, { language, translations, updatedAt: new Date(Date.parse(basedOn) + 1).toISOString(), changed: 1 });
      return true;
    });
    if (stored) notify();
    return stored;
  },
  setNutrition: async (id, basedOn, nutrition) => {
    const recipes = getDatabase().recipes;
    const stored = await getDatabase().transaction('rw', recipes, async () => {
      const recipe = await recipes.get(id);
      if (!recipe || recipe.deletedAt || recipe.updatedAt !== basedOn) return false;
      // One millisecond later, so sync passes it on, without moving the recipe in the list
      await recipes.update(id, { nutrition, updatedAt: new Date(Date.parse(basedOn) + 1).toISOString(), changed: 1 });
      return true;
    });
    if (stored) notify();
    return stored;
  },
  setTags: async (changes) => {
    const recipes = getDatabase().recipes;
    const stored = await getDatabase().transaction('rw', recipes, async () => {
      const ids: string[] = [];
      for (const { id, basedOn, tags, translations } of changes) {
        const recipe = await recipes.get(id);
        if (!recipe || recipe.deletedAt || recipe.updatedAt !== basedOn) continue;
        // One millisecond later, so sync passes it on, without moving the recipe in the list
        await recipes.update(id, { tags, translations, updatedAt: new Date(Date.parse(basedOn) + 1).toISOString(), changed: 1 });
        ids.push(id);
      }
      return ids;
    });
    if (stored.length) notify();
    return stored;
  },
  setMine: async (id, mine) => {
    const recipes = getDatabase().recipes;
    await getDatabase().transaction('rw', recipes, async () => {
      const before = await getLive(id);
      if (!before) return;
      // One millisecond later, so sync passes it on, without moving the recipe in the list
      await recipes.update(id, { ...mine, updatedAt: new Date(Date.parse(before.updatedAt) + 1).toISOString(), changed: 1 });
    });
    notify();
  },
  setCookbooks: async (id, cookbookIds) => {
    await setCookbooks(id, cookbookIds);
    notify();
  },
  listCookbooks: async () =>
    (await getDatabase().cookbooks.toArray())
      .filter((cookbook) => !cookbook.deletedAt)
      .map(toCookbook)
      .sort((a, b) => a.name.localeCompare(b.name)),
  createCookbook: async (input, collectionId) => {
    const id = Crypto.randomUUID();
    const now = new Date().toISOString();
    await getDatabase().cookbooks.add({
      ...input,
      id,
      collectionId,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
      changed: 1,
      onAccount: 0,
    });
    notify();
    return id;
  },
  updateCookbook: async (id, input) => {
    const before = await getDatabase().cookbooks.get(id);
    if (!before || before.deletedAt) return;
    await getDatabase().cookbooks.update(id, { ...input, updatedAt: new Date().toISOString(), changed: 1 });
    notify();
  },
  removeCookbook: async (id, withRecipes) => {
    const cookbooks = getDatabase().cookbooks;
    const before = await cookbooks.get(id);
    if (!before || before.deletedAt) return;
    const members = await getDatabase()
      .recipes.filter((recipe) => !recipe.deletedAt && (recipe.cookbookIds ?? []).includes(id))
      .toArray();
    for (const recipe of members) {
      const others = recipe.cookbookIds.filter((other) => other !== id);
      if (withRecipes && others.length === 0) await deleteRecipe(recipe);
      else await setCookbooks(recipe.id, others);
    }
    if (before.onAccount) {
      const now = new Date().toISOString();
      await cookbooks.put({ ...before, description: null, deletedAt: now, updatedAt: now, changed: 1 });
    } else {
      await cookbooks.delete(id);
    }
    notify();
  },
  listGroceries: async () =>
    (await getDatabase().groceries.toArray())
      .filter((item) => !item.deletedAt)
      .map(toGrocery),
  addGroceries: async (items, collectionId, place) => {
    const times = addedTimes(items.length, Date.now(), place);
    const added = items.map((input, index) => ({
      ...input,
      id: Crypto.randomUUID(),
      addedBy: null,
      tickedAt: null,
      collectionId,
      position: times[index].position,
      createdAt: times[index].createdAt,
      updatedAt: times[index].createdAt,
    }));
    await getDatabase().groceries.bulkAdd(added.map((item) => ({ ...item, deletedAt: null, changed: 1 as const, onAccount: 0 as const })));
    notify('groceries');
    return added;
  },
  tickGroceries: async (ids, ticked, position) => {
    const now = new Date().toISOString();
    await getDatabase()
      .groceries.where('id')
      .anyOf(ids)
      .filter((item) => !item.deletedAt)
      .modify({ tickedAt: ticked ? now : null, ...(position === undefined ? {} : { position }), updatedAt: now, changed: 1 });
    notify('groceries');
  },
  editGroceries: async (ids, change) => {
    const groceries = getDatabase().groceries;
    const [first, ...rest] = ids;
    if (!first) return;
    const now = new Date().toISOString();
    await getDatabase().transaction('rw', groceries, async () => {
      const item = await groceries.get(first);
      if (item && !item.deletedAt) await groceries.put({ ...item, ...change, updatedAt: now, changed: 1 });
      // The others of the row go, as the new amount replaces their total
      for (const other of await groceries.bulkGet(rest)) {
        if (!other || other.deletedAt) continue;
        if (other.onAccount) await groceries.put({ ...other, deletedAt: now, updatedAt: now, changed: 1 });
        else await groceries.delete(other.id);
      }
    });
    notify('groceries');
  },
  removeGroceries: async (ids) => {
    const groceries = getDatabase().groceries;
    const now = new Date().toISOString();
    await getDatabase().transaction('rw', groceries, async () => {
      for (const item of await groceries.bulkGet(ids)) {
        if (!item || item.deletedAt) continue;
        // Kept as a delete mark while the account has it, like a recipe
        if (item.onAccount) await groceries.put({ ...item, deletedAt: now, updatedAt: now, changed: 1 });
        else await groceries.delete(item.id);
      }
    });
    notify('groceries');
  },
  restoreGroceries: async (items) => {
    const groceries = getDatabase().groceries;
    const now = new Date().toISOString();
    await getDatabase().transaction('rw', groceries, async () => {
      for (const item of items) {
        const kept = await groceries.get(item.id);
        // Newer than the delete mark, so sync brings it back everywhere
        await groceries.put({ ...item, updatedAt: now, deletedAt: null, changed: 1, onAccount: kept?.onAccount ?? 0 });
      }
    });
    notify('groceries');
  },
  savePhoto,
  photoUrl,
  subscribe: (listener, only) => {
    getChannel();
    listeners.set(listener, only);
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
      applied();
      return true;
    },
    applied: fromAccount.flush,
    adopt: async (defaultId, known) => {
      const recipes = getDatabase().recipes;
      const cookbooks = getDatabase().cookbooks;
      let moved = 0;
      // Cookbooks first, so one taken over under a new id keeps its recipes (adopted next)
      await getDatabase().transaction('rw', recipes, cookbooks, async () => {
        for (const cookbook of await cookbooks.where('changed').equals(1).toArray()) {
          if (cookbook.collectionId === null) {
            await cookbooks.update(cookbook.id, { collectionId: defaultId });
          } else if (!known.includes(cookbook.collectionId)) {
            moved += 1;
            await cookbooks.delete(cookbook.id);
            if (cookbook.deletedAt) continue;
            const id = Crypto.randomUUID();
            await cookbooks.add({ ...cookbook, id, collectionId: defaultId, onAccount: 0 });
            await recipes
              .filter((recipe) => (recipe.cookbookIds ?? []).includes(cookbook.id))
              .modify((recipe) => {
                recipe.cookbookIds = recipe.cookbookIds.map((other) => (other === cookbook.id ? id : other));
              });
          }
        }
      });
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
      // A cookbook's new id is written into its recipes without a new `updatedAt`
      recipeRows.forget(moved > 0);
      return moved;
    },
    dropOutside: async (known) => {
      const groceries = getDatabase().groceries;
      const goneGroceries = await groceries
        .filter((item) => !item.changed && item.collectionId !== null && !known.includes(item.collectionId))
        .primaryKeys();
      if (goneGroceries.length) {
        await groceries.bulkDelete(goneGroceries);
        notify();
      }
      const cookbooks = getDatabase().cookbooks;
      const goneCookbooks = await cookbooks
        .filter((cookbook) => !cookbook.changed && cookbook.collectionId !== null && !known.includes(cookbook.collectionId))
        .primaryKeys();
      if (goneCookbooks.length) {
        await cookbooks.bulkDelete(goneCookbooks);
        notify();
      }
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
      const cookbooks = getDatabase().cookbooks;
      const groceries = getDatabase().groceries;
      await getDatabase().transaction('rw', recipes, cookbooks, groceries, async () => {
        await groceries.filter((item) => !!item.deletedAt).delete();
        await groceries.toCollection().modify({ changed: 1, onAccount: 0 });
        await recipes.filter((recipe) => !!recipe.deletedAt).delete();
        await recipes.toCollection().modify({ changed: 1, onAccount: 0 });
        await cookbooks.filter((cookbook) => !!cookbook.deletedAt).delete();
        await cookbooks.toCollection().modify({ changed: 1, onAccount: 0 });
      });
      notify();
    },
    changedCookbooks: async () =>
      (await getDatabase().cookbooks.where('changed').equals(1).sortBy('updatedAt')).map(toSyncCookbook),
    markCookbookUploaded: async (id, updatedAt) => {
      const cookbooks = getDatabase().cookbooks;
      await getDatabase().transaction('rw', cookbooks, async () => {
        const cookbook = await cookbooks.get(id);
        if (!cookbook || cookbook.updatedAt !== updatedAt) return;
        if (cookbook.deletedAt) await cookbooks.delete(id);
        else await cookbooks.update(id, { changed: 0, onAccount: 1 });
      });
    },
    applyRemoteCookbook: async (cookbook) => {
      const cookbooks = getDatabase().cookbooks;
      const local = await cookbooks.get(cookbook.id);
      if (local?.changed && local.updatedAt >= cookbook.updatedAt) return false;
      if (
        local
          ? !local.changed && local.updatedAt === cookbook.updatedAt && local.collectionId === cookbook.collectionId
          : cookbook.deletedAt
      ) {
        return false;
      }
      if (cookbook.deletedAt) await cookbooks.delete(cookbook.id);
      else await cookbooks.put({ ...cookbook, deletedAt: null, changed: 0, onAccount: 1 });
      applied();
      return true;
    },
    changedGroceries: async () =>
      (await getDatabase().groceries.where('changed').equals(1).sortBy('updatedAt')).map(toSyncGrocery),
    markGroceryUploaded: async (id, updatedAt) => {
      const groceries = getDatabase().groceries;
      await getDatabase().transaction('rw', groceries, async () => {
        const item = await groceries.get(id);
        if (!item || item.updatedAt !== updatedAt) return;
        if (item.deletedAt) await groceries.delete(id);
        else await groceries.update(id, { changed: 0, onAccount: 1 });
      });
    },
    applyRemoteGrocery: async (item) => {
      const groceries = getDatabase().groceries;
      const local = await groceries.get(item.id);
      if (local?.changed && local.updatedAt >= item.updatedAt) return false;
      if (
        local
          ? !local.changed && local.updatedAt === item.updatedAt && local.collectionId === item.collectionId &&
            local.addedBy === item.addedBy
          : item.deletedAt
      ) {
        return false;
      }
      if (item.deletedAt) await groceries.delete(item.id);
      else await groceries.put({ ...item, deletedAt: null, changed: 0, onAccount: 1 });
      applied('groceries');
      return true;
    },
    adoptGroceries: async (listId, known) => {
      const groceries = getDatabase().groceries;
      let moved = 0;
      await getDatabase().transaction('rw', groceries, async () => {
        for (const item of await groceries.where('changed').equals(1).toArray()) {
          if (item.collectionId === null) {
            await groceries.update(item.id, { collectionId: listId });
          } else if (!known.includes(item.collectionId)) {
            // From another account: a new item on this one's list, under a new id
            moved += 1;
            await groceries.delete(item.id);
            if (!item.deletedAt) await groceries.add({ ...item, id: Crypto.randomUUID(), collectionId: listId, addedBy: null, onAccount: 0 });
          }
        }
      });
      return moved;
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

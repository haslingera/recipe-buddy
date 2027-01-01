import { createContext, use, useCallback, useEffect, useMemo, useRef, useSyncExternalStore, type ReactNode } from 'react';
import type { RealtimeChannel } from '@supabase/supabase-js';
import { AppState, Platform } from 'react-native';

import { useRecipeRepository, type SyncRecipe, type SyncStore } from '@/db';
import type { Recipe } from '@/types/recipe';

import { useAccount } from './account';
import { blobBytes } from './blobBytes';
import { onPreferencesChanged, releaseFoodPreferences, startFoodPreferences, syncFoodPreferences } from './foodPreferences';
import { canEdit, fetchCollections, homeCollection, forgetCollections, knownCollectionIds, shownCollection } from './collections';
import { removeSentPhotos } from './sendRecipe';
import { forgetMyName } from './sharing';
import { supabase } from './supabase';
import { accountPhotos, photoToUpload } from './uploadPhoto';

// Sync between this device and the account (Supabase, see supabase/migrations). The device stays the source: every
// change is stored here first, and sync uploads what changed and downloads what changed elsewhere. A recipe is the
// unit, and its most recent change wins. It runs by itself while signed in: at start, after every change, when the
// app comes back to the front and when the connection returns.

/** Why the last sync didn't finish. */
export type SyncProblem = 'offline' | 'failed' | 'limit';

export type SyncStatus = {
  syncing: boolean;
  /** When the last sync finished, or null if it never did on this device. */
  lastSynced: string | null;
  problem: SyncProblem | null;
  /** Local changes not yet uploaded. */
  waiting: number;
};

const bucket = accountPhotos;
/** Downloads look this far back before the last one, so a change saved while that one ran is never missed. */
const overlapMs = 60_000;
const pageSize = 200;
/** Photos downloaded side by side: what a browser opens to one server. */
const photosAtOnce = 6;
/** A change is uploaded this long after it was made, so a few quick edits go up together. */
const changeDelayMs = 1500;

// Kept in localStorage per account: where the downloads stopped, and when a sync last finished
// v2: every recipe came down once more for who added it (addedBy)
const cursorKey = (userId: string) => `sync.cursor.v2.${userId}`;
const cookbookCursorKey = (userId: string) => `sync.cookbooks.${userId}`;
const groceryCursorKey = (userId: string) => `sync.groceries.${userId}`;
const lastSyncedKey = (userId: string) => `sync.lastSynced.${userId}`;

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string | null) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    // Without storage, the next sync just looks further back
  }
}

type RemoteRow = {
  id: string;
  collection_id: string;
  /** Who added it; null once that account is gone. */
  user_id: string | null;
  data: Omit<Recipe, 'id' | 'collectionId' | 'addedBy' | 'imagePath' | 'createdAt' | 'updatedAt' | 'cookbookIds' | 'language' | 'translations' | 'nutrition'> & {
    cookbookIds?: string[];
    language?: string | null;
    translations?: Recipe['translations'];
    nutrition?: Recipe['nutrition'];
  };
  image_path: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
  synced_at: string;
};

/** Postgres answers with microseconds and an offset; the app keeps times as JavaScript writes them. */
const iso = (time: string) => new Date(time).toISOString();

type RemoteCookbook = {
  id: string;
  collection_id: string;
  name: string;
  description: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
  synced_at: string;
};

type RemoteGrocery = {
  id: string;
  collection_id: string;
  user_id: string | null;
  name: string;
  amount: number | null;
  unit: string;
  recipe_id: string | null;
  recipe_title: string | null;
  ticked_at: string | null;
  /** Null from a server that doesn't have positions yet. */
  position: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
  synced_at: string;
};

function toData({ id, collectionId, addedBy, imagePath, createdAt, updatedAt, deletedAt, ...data }: SyncRecipe) {
  return data;
}

class SyncError extends Error {
  constructor(public problem: SyncProblem, cause?: unknown) {
    super(problem);
    this.cause = cause;
  }
}

/** A failed request: no connection, the account is full, or something else. */
function fail(error: { message?: string; code?: string; name?: string } | unknown): never {
  const { message = '', code = '', name = '' } = (error ?? {}) as { message?: string; code?: string; name?: string };
  if (message.includes('recipe_limit') || message.includes('grocery_limit')) throw new SyncError('limit', error);
  if (/fetch|network|load failed/i.test(`${message} ${name}`) || name === 'StorageUnknownError') {
    throw new SyncError('offline', error);
  }
  console.warn('Sync failed', code, message);
  throw new SyncError('failed', error);
}

// Photos are stored by their name alone (a new uuid each), so a recipe keeps its photo when it moves between collections
async function uploadPhoto(store: SyncStore, imagePath: string) {
  const storage = supabase().storage.from(bucket);
  const bytes = await photoToUpload(store, imagePath);
  if (!bytes) return;
  // A photo never changes under its name (a new one gets a new name), so one that is there already is done
  const { error } = await storage.upload(imagePath, bytes, { contentType: 'image/jpeg', upsert: false });
  if (error && !/exists|duplicate/i.test(error.message) && (error as { statusCode?: string }).statusCode !== '409') {
    fail(error);
  }
}

/** Every upload adds the collections it changed to `touched`, so the other devices in them can be told. */
type Touched = Set<string>;

/**
 * Uploads the changed recipes, each after its photo. A recipe whose photo can't go up (not for want of a connection)
 * waits on this device for the next sync and doesn't hold up the others: without its photo it would come to the other
 * devices bare. Returns how many wait so.
 */
async function upload(store: SyncStore, touched: Touched): Promise<number> {
  let held = 0;
  for (const recipe of await store.changed()) {
    // Every changed recipe has its collection by now (`adopt`)
    if (!recipe.collectionId) continue;
    if (recipe.imagePath && !recipe.deletedAt) {
      try {
        await uploadPhoto(store, recipe.imagePath);
      } catch (error) {
        if (error instanceof SyncError && error.problem === 'offline') throw error;
        console.warn('A photo could not be uploaded, its recipe waits', error);
        held += 1;
        continue;
      }
    }
    const { data, error } = await supabase().rpc('save_recipe', {
      p_id: recipe.id,
      p_collection_id: recipe.collectionId,
      p_data: toData(recipe),
      p_image_path: recipe.imagePath,
      p_created_at: recipe.createdAt,
      p_updated_at: recipe.updatedAt,
      p_deleted_at: recipe.deletedAt,
    });
    if (error) fail(error);
    const [result] = (data ?? []) as { saved: boolean; unused_photo: string | null }[];
    // Not saved: the account has a newer change of it, which the download brings and which then wins here too
    if (result?.saved) {
      await store.markUploaded(recipe.id, recipe.updatedAt);
      touched.add(recipe.collectionId);
    }
    if (result?.unused_photo) await supabase().storage.from(bucket).remove([result.unused_photo]);
  }
  return held;
}

// Cookbooks go up before the recipes in them, and come down the same way as recipes, with a cursor of their own
async function uploadCookbooks(store: SyncStore, touched: Touched) {
  for (const cookbook of await store.changedCookbooks()) {
    if (!cookbook.collectionId) continue;
    const { data, error } = await supabase().rpc('save_cookbook', {
      p_id: cookbook.id,
      p_collection_id: cookbook.collectionId,
      p_name: cookbook.name,
      p_description: cookbook.description,
      p_created_at: cookbook.createdAt,
      p_updated_at: cookbook.updatedAt,
      p_deleted_at: cookbook.deletedAt,
    });
    if (error) fail(error);
    if (data === true) {
      await store.markCookbookUploaded(cookbook.id, cookbook.updatedAt);
      touched.add(cookbook.collectionId);
    }
  }
}

async function downloadCookbooks(store: SyncStore, userId: string) {
  const stored = read(cookbookCursorKey(userId));
  let after = stored ? new Date(new Date(stored).getTime() - overlapMs).toISOString() : null;
  let newest = stored;
  for (;;) {
    let query = supabase().from('cookbooks').select('*').order('synced_at').limit(pageSize);
    if (after) query = query.gt('synced_at', after);
    const { data, error } = await query;
    if (error) fail(error);
    const rows = (data ?? []) as RemoteCookbook[];
    for (const row of rows) {
      await store.applyRemoteCookbook({
        id: row.id,
        collectionId: row.collection_id,
        name: row.name,
        description: row.description,
        createdAt: iso(row.created_at),
        updatedAt: iso(row.updated_at),
        deletedAt: row.deleted_at ? iso(row.deleted_at) : null,
      });
      newest = row.synced_at;
    }
    if (rows.length < pageSize) break;
    after = rows[rows.length - 1].synced_at;
  }
  if (newest) write(cookbookCursorKey(userId), newest);
}

// The grocery list goes up and comes down like the cookbooks, with a cursor of its own
async function uploadGroceries(store: SyncStore, touched: Touched) {
  for (const item of await store.changedGroceries()) {
    if (!item.collectionId) continue;
    const { data, error } = await supabase().rpc('save_grocery_item', {
      p_id: item.id,
      p_collection_id: item.collectionId,
      p_name: item.name,
      p_amount: item.amount,
      p_unit: item.unit,
      p_recipe_id: item.recipeId,
      p_recipe_title: item.recipeTitle,
      p_ticked_at: item.tickedAt,
      p_position: item.position,
      p_created_at: item.createdAt,
      p_updated_at: item.updatedAt,
      p_deleted_at: item.deletedAt,
    });
    if (error) fail(error);
    if (data === true) {
      await store.markGroceryUploaded(item.id, item.updatedAt);
      touched.add(item.collectionId);
    }
  }
}

async function downloadGroceries(store: SyncStore, userId: string) {
  const stored = read(groceryCursorKey(userId));
  let after = stored ? new Date(new Date(stored).getTime() - overlapMs).toISOString() : null;
  let newest = stored;
  for (;;) {
    let query = supabase().from('grocery_items').select('*').order('synced_at').limit(pageSize);
    if (after) query = query.gt('synced_at', after);
    const { data, error } = await query;
    if (error) fail(error);
    const rows = (data ?? []) as RemoteGrocery[];
    for (const row of rows) {
      await store.applyRemoteGrocery({
        id: row.id,
        collectionId: row.collection_id,
        name: row.name,
        amount: row.amount,
        unit: row.unit,
        recipeId: row.recipe_id,
        recipeTitle: row.recipe_title,
        addedBy: row.user_id,
        tickedAt: row.ticked_at ? iso(row.ticked_at) : null,
        position: row.position ?? iso(row.created_at),
        createdAt: iso(row.created_at),
        updatedAt: iso(row.updated_at),
        deletedAt: row.deleted_at ? iso(row.deleted_at) : null,
      });
      newest = row.synced_at;
    }
    if (rows.length < pageSize) break;
    after = rows[rows.length - 1].synced_at;
  }
  if (newest) write(groceryCursorKey(userId), newest);
}

/** The photo of a recipe from the account, unless this device has it. False if it couldn't be loaded. */
async function downloadPhoto(store: SyncStore, { image_path: imagePath, deleted_at: deletedAt }: RemoteRow): Promise<boolean> {
  if (!imagePath || deletedAt || (await store.hasPhoto(imagePath))) return true;
  const photo = await supabase().storage.from(bucket).download(imagePath);
  // A photo that can't be loaded leaves the recipe without one here; the recipe itself still comes
  if (photo.data) await store.storePhoto(imagePath, await blobBytes(photo.data));
  else console.warn('A synced photo could not be loaded', photo.error?.message);
  return !!photo.data;
}

/** Starts `run` for each row in order, at most `count` of them at a time, and answers each one's end by the row's id. */
function eachAtOnce<Row extends { id: string }, Result>(count: number, rows: Row[], run: (row: Row) => Promise<Result>): Map<string, Promise<Result>> {
  const lanes: Promise<unknown>[] = Array.from({ length: count }, () => Promise.resolve());
  const ends = new Map<string, Promise<Result>>();
  rows.forEach((row, index) => {
    const end = lanes[index % count].then(() => run(row));
    // One that fails is told to whoever waits for it, and doesn't hold up its lane
    lanes[index % count] = end.catch(() => {});
    ends.set(row.id, end);
  });
  return ends;
}

/** Runs the downloads side by side, waits for all of them, and only then fails with the first that did. */
async function allDone(downloads: Promise<void>[]) {
  const failed = (await Promise.allSettled(downloads)).find((result) => result.status === 'rejected');
  if (failed) throw failed.reason;
}

async function download(store: SyncStore, userId: string) {
  const stored = read(cursorKey(userId));
  let after = stored ? new Date(new Date(stored).getTime() - overlapMs).toISOString() : null;
  let newest = stored;
  for (;;) {
    let query = supabase().from('recipes').select('*').order('synced_at').limit(pageSize);
    if (after) query = query.gt('synced_at', after);
    const { data, error } = await query;
    if (error) fail(error);
    const rows = (data ?? []) as RemoteRow[];
    // Several photos at once, while the recipes still come in one after the other, each once its photo is here
    // (once one of them fails, the photos not started yet stay where they are)
    let going = true;
    const photos = eachAtOnce(photosAtOnce, rows, async (row) => going && downloadPhoto(store, row));
    try {
      for (const row of rows) {
        // Asked for once more as its turn comes: a recipe before it that gave up the same photo took it along
        if (await photos.get(row.id)) await downloadPhoto(store, row);
        await store.applyRemote({
          ...row.data,
          // Recipes saved by an older version have no notes or rating
          notes: row.data.notes ?? null,
          rating: row.data.rating ?? null,
          cookbookIds: row.data.cookbookIds ?? [],
          // Nor a language or translations
          language: row.data.language ?? null,
          translations: row.data.translations ?? {},
          // Nor nutrition
          nutrition: row.data.nutrition ?? null,
          id: row.id,
          collectionId: row.collection_id,
          addedBy: row.user_id,
          imagePath: row.image_path,
          createdAt: iso(row.created_at),
          updatedAt: iso(row.updated_at),
          deletedAt: row.deleted_at ? iso(row.deleted_at) : null,
        });
        newest = row.synced_at;
      }
    } finally {
      going = false;
    }
    if (rows.length < pageSize) break;
    after = rows[rows.length - 1].synced_at;
  }
  if (newest) write(cursorKey(userId), newest);
}

/**
 * "Something changed" between the devices of a collection, so a ticked grocery shows on the other phone in the shop
 * within seconds, not at its next sync. One Supabase Realtime broadcast channel per collection: a device that uploaded
 * something pings it, the others sync. The ping carries nothing but the fact; the data still comes through the
 * (row level secured) downloads. While the app is in the background the connection may drop, and coming back to the
 * front syncs anyway.
 */
class LiveChannels {
  private channels = new Map<string, RealtimeChannel>();
  private timer: ReturnType<typeof setTimeout> | null = null;

  /** What a ping from another device starts: the provider's sync. */
  onChange: () => void = () => {};

  /** Listens to these collections, and to no others. */
  listen(collectionIds: string[]) {
    for (const [id, channel] of this.channels) {
      if (collectionIds.includes(id)) continue;
      supabase().removeChannel(channel);
      this.channels.delete(id);
    }
    for (const id of collectionIds) {
      if (this.channels.has(id)) continue;
      const channel = supabase()
        .channel(liveTopic(id))
        .on('broadcast', { event: liveEvent }, () => this.changed())
        .subscribe();
      this.channels.set(id, channel);
    }
  }

  /** Tells the other devices in these collections to sync. */
  ping(collectionIds: Iterable<string>) {
    for (const id of collectionIds) {
      // Not listened to yet (a collection made in this run): the others look at their next sync anyway
      this.channels
        .get(id)
        ?.send({ type: 'broadcast', event: liveEvent, payload: {} })
        .catch(() => {});
    }
  }

  // A few pings in a row (one per upload of the other device) make one sync
  private changed() {
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      this.timer = null;
      this.onChange();
    }, liveDelayMs);
  }
}

const liveTopic = (collectionId: string) => `collection-changes:${collectionId}`;
const liveEvent = 'changed';
const liveDelayMs = 150;
const live = new LiveChannels();

// The status, as a small store the settings screen reads
let status: SyncStatus = { syncing: false, lastSynced: null, problem: null, waiting: 0 };
const statusListeners = new Set<() => void>();

function setStatus(update: Partial<SyncStatus>) {
  status = { ...status, ...update };
  statusListeners.forEach((listener) => listener());
}

function subscribeStatus(listener: () => void) {
  statusListeners.add(listener);
  return () => {
    statusListeners.delete(listener);
  };
}

type SyncContext = {
  /** Syncs now, for the "Sync now" row after a problem. */
  syncNow: () => Promise<void>;
  /** After signing out or deleting the account: the recipes stay, as if never on an account. */
  forget: (userId: string) => Promise<void>;
};

const Context = createContext<SyncContext | null>(null);

/** Runs sync while someone is signed in. Inside DatabaseProvider. */
export function SyncProvider({ children }: { children: ReactNode }) {
  const repository = useRecipeRepository();
  const store = repository.sync;
  const account = useAccount();
  const userId = account.status === 'signedIn' ? account.userId : null;
  const running = useRef<Promise<void> | null>(null);
  const again = useRef(false);
  // Changes that sync itself makes (downloads) are not new local changes to upload
  const applying = useRef(false);
  // The latest syncNow, for a follow-up run it schedules for itself
  const followUp = useRef<() => void>(() => {});

  const countWaiting = useCallback(
    async () =>
      setStatus({
        waiting: (await store.changed()).length + (await store.changedCookbooks()).length + (await store.changedGroceries()).length,
      }),
    [store],
  );

  const syncNow = useCallback(async () => {
    if (!userId) return;
    if (running.current) {
      again.current = true;
      return running.current;
    }
    const run = async () => {
      // Recipes held back by their photo in the last round
      let held = 0;
      setStatus({ syncing: true });
      do {
        again.current = false;
        try {
          applying.current = true;
          // The collections first: a recipe made while signed out goes into the default one, and the recipes of a
          // collection the account is no longer in leave this device
          const before = knownCollectionIds(userId);
          const collections = await fetchCollections(userId).catch(fail);
          const known = collections.map((collection) => collection.id);
          // A collection joined since the last look has recipes older than where the downloads stopped
          if (known.some((id) => !before.includes(id))) {
            write(cursorKey(userId), null);
            write(cookbookCursorKey(userId), null);
            write(groceryCursorKey(userId), null);
          }
          const home = homeCollection(collections);
          // A change to a recipe the account may only view (its role changed meanwhile) can't go up: it stays as a new
          // recipe in the default collection, and the original comes down again as it is
          const editable = collections.filter(canEdit).map((collection) => collection.id);
          if (home && (await store.adopt(home.id, editable)) > 0) {
            write(cursorKey(userId), null);
            write(cookbookCursorKey(userId), null);
          }
          // The grocery list of the collection shown takes what was put on it signed out, or on another account
          const list = shownCollection(userId, collections);
          if (list && canEdit(list) && (await store.adoptGroceries(list.id, editable)) > 0) write(groceryCursorKey(userId), null);
          const touched: Touched = new Set();
          try {
            await uploadCookbooks(store, touched);
            held = await upload(store, touched);
            await uploadGroceries(store, touched);
          } finally {
            // Whatever went up, the others in its collections fetch it now rather than at their next look
            live.ping(touched);
          }
          await allDone([downloadCookbooks(store, userId), download(store, userId), downloadGroceries(store, userId), syncFoodPreferences(userId)]);
          await store.dropOutside(known);
          live.listen(known);
          if (held) {
            // Everything else went through, but not all of it is on the account yet
            setStatus({ problem: 'failed' });
          } else {
            const now = new Date().toISOString();
            write(lastSyncedKey(userId), now);
            setStatus({ lastSynced: now, problem: null });
          }
        } catch (error) {
          held = 0;
          setStatus({ problem: error instanceof SyncError ? error.problem : 'failed' });
          if (!(error instanceof SyncError)) console.warn('Sync failed', error);
        } finally {
          // The screens hear of the last of it while it still counts as the download's, not as a change made here
          store.applied();
          applying.current = false;
        }
        // Inside the loop: asked to sync while counting, it still runs again
        await countWaiting();
      } while (again.current);
      setStatus({ syncing: false });
      // A change made while this ran (its notice was taken for the download's) goes up next. Recipes held back by their
      // photo don't count: they wait for the next sync, or this would go round and round
      if (status.waiting > held && (held || !status.problem)) setTimeout(() => followUp.current(), changeDelayMs);
    };
    running.current = run().finally(() => {
      running.current = null;
    });
    return running.current;
  }, [userId, store, countWaiting]);

  useEffect(() => {
    followUp.current = syncNow;
    live.onChange = syncNow;
  }, [syncNow]);

  // Signed in (or at start, still signed in): sync once, with this account's last time shown meanwhile
  useEffect(() => {
    if (!userId) {
      setStatus({ syncing: false, lastSynced: null, problem: null, waiting: 0 });
      live.listen([]);
      return;
    }
    setStatus({ lastSynced: read(lastSyncedKey(userId)), problem: null });
    startFoodPreferences(userId);
    syncNow();
  }, [userId, syncNow]);

  // After every change made here, a moment later
  useEffect(() => {
    if (!userId) return;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const soon = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(syncNow, changeDelayMs);
    };
    const unsubscribe = repository.subscribe(() => {
      if (applying.current) return;
      countWaiting();
      soon();
    });
    const stopPreferences = onPreferencesChanged(soon);
    return () => {
      unsubscribe();
      stopPreferences();
      if (timer) clearTimeout(timer);
    };
  }, [userId, repository, syncNow, countWaiting]);

  // Back in front, and (web) back online
  useEffect(() => {
    if (!userId) return;
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active') syncNow();
    });
    if (Platform.OS !== 'web') return () => appState.remove();
    const onVisible = () => document.visibilityState === 'visible' && syncNow();
    window.addEventListener('online', syncNow);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      appState.remove();
      window.removeEventListener('online', syncNow);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [userId, syncNow]);

  const forget = useCallback(
    async (forgottenUserId: string) => {
      await running.current;
      await store.forgetAccount();
      forgetCollections(forgottenUserId);
      forgetMyName(forgottenUserId);
      write(cursorKey(forgottenUserId), null);
      write(cookbookCursorKey(forgottenUserId), null);
      write(groceryCursorKey(forgottenUserId), null);
      write(lastSyncedKey(forgottenUserId), null);
    },
    [store],
  );

  const value = useMemo(() => ({ syncNow, forget }), [syncNow, forget]);
  return <Context value={value}>{children}</Context>;
}

export function useSyncStatus(): SyncStatus {
  return useSyncExternalStore(
    subscribeStatus,
    () => status,
    () => status,
  );
}

export function useSync(): SyncContext {
  const context = use(Context);
  if (!context) throw new Error('useSync needs SyncProvider');
  return context;
}

/** Signs out on this device. The recipes stay here, as if they had never been on an account. */
export async function signOut(forget: SyncContext['forget'], userId: string) {
  // Only this device: works offline too, and other devices stay signed in
  await supabase().auth.signOut({ scope: 'local' });
  await forget(userId);
}

/**
 * Deletes the account and everything in it online: the photos of its own collections and of the recipes it sent first,
 * then the account with those collections, their recipes and its sent links.
 */
export async function deleteAccount(forget: SyncContext['forget'], userId: string): Promise<boolean> {
  try {
    // The photos of the recipes it sent as links, which go with the account
    await removeSentPhotos();
    const { data, error: listError } = await supabase().rpc('my_photos');
    if (listError) throw listError;
    const photos = ((data ?? []) as { image_path: string }[]).map((row) => row.image_path);
    for (let start = 0; start < photos.length; start += 500) {
      const { error: removeError } = await supabase().storage.from(bucket).remove(photos.slice(start, start + 500));
      if (removeError) throw removeError;
    }
    const { error } = await supabase().rpc('delete_account');
    if (error) throw error;
  } catch (error) {
    console.warn('Deleting the account failed', error);
    return false;
  }
  await supabase().auth.signOut({ scope: 'local' });
  await forget(userId);
  releaseFoodPreferences();
  return true;
}

import * as Crypto from 'expo-crypto';
import { useSyncExternalStore } from 'react';

import type { useLanguage } from '@/i18n';
import type { Recipe } from '@/types/recipe';

import { useAccount } from './account';
import { supabase } from './supabase';

// Collections: every recipe on an account is in one. An account starts with its own; sharing your recipes means sharing
// it, so someone who joins shares the inviter's. The app hardly shows them: with one there is no trace of it, and only
// someone with two sets of recipes (their own kept apart, or a second group) switches between them, each named by its
// people ("Andreas & Lena", "Just you"). The list lives on the server (supabase/migrations) and is kept here per
// account, so the app shows it offline too. Signed out there are none: the app shows all recipes, as before.

export type CollectionRole = 'owner' | 'editor' | 'viewer';

export type Collection = {
  id: string;
  /** Null for the default collection until it is renamed: shown as "My recipes" in the reader's language. */
  name: string | null;
  isDefault: boolean;
  role: CollectionRole;
  ownerId: string;
  /** The owner's name, as they chose it (null if they never did). */
  ownerName: string | null;
  /** Everyone else in it, the owner first: empty for a collection shared with nobody. */
  others: string[];
  /**
   * The names of the people in it, and of anyone who added one of its recipes, by user id (people without a name are
   * left out). Missing in a list kept by an older version, until the next sync.
   */
  names?: Record<string, string>;
};

/** What the overview shows: one collection. */
export type CollectionChoice = { kind: 'collection'; collection: Collection };

export type CollectionProblem = 'offline' | 'failed' | 'limit';

const listKey = (userId: string) => `collections.${userId}`;
const currentKey = (userId: string) => `collections.current.${userId}`;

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
    // Without storage the list is fetched again at the next sync
  }
}

type Stored = { collections: Collection[] | null; current: string | null };

// Per account, read from storage once and then kept here
const cache = new Map<string, Stored>();
const listeners = new Set<() => void>();

function stored(userId: string): Stored {
  let entry = cache.get(userId);
  if (!entry) {
    let collections: Collection[] | null = null;
    try {
      const raw = read(listKey(userId));
      collections = raw ? (JSON.parse(raw) as Collection[]) : null;
    } catch {
      collections = null;
    }
    entry = { collections, current: read(currentKey(userId)) };
    cache.set(userId, entry);
  }
  return entry;
}

function update(userId: string, next: Partial<Stored>) {
  const entry = { ...stored(userId), ...next };
  cache.set(userId, entry);
  if ('collections' in next) write(listKey(userId), next.collections ? JSON.stringify(next.collections) : null);
  if ('current' in next) write(currentKey(userId), next.current ?? null);
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

const signedOut: Stored = { collections: null, current: null };

/**
 * The collections of the signed-in account and the one the overview shows (the last one chosen, or the default one).
 * `collections` is null while signed out, and until the first sync has fetched them.
 */
export function useCollections() {
  const account = useAccount();
  const userId = account.status === 'signedIn' ? account.userId : null;
  const entry = useSyncExternalStore(
    subscribe,
    () => (userId ? stored(userId) : signedOut),
    () => signedOut,
  );
  const collections = entry.collections;
  const chosen = chosenCollection(collections, entry.current);
  const choice: CollectionChoice | null = chosen ? { kind: 'collection', collection: chosen } : null;

  return {
    userId,
    collections,
    choice,
    /** Where a new recipe goes: the collection shown. Null while signed out. */
    newRecipeCollection: chosen,
    choose: (id: string) => {
      if (userId) update(userId, { current: id });
    },
  };
}

/** The collection shown: the one last chosen, else the recipes shared with others (someone who joined sees them first). */
function chosenCollection(collections: Collection[] | null, current: string | null): Collection | null {
  const fallback = sharedCollection(collections) ?? homeCollection(collections) ?? collections?.[0] ?? null;
  return collections?.find((collection) => collection.id === current) ?? fallback;
}

/** Like `useCollections().newRecipeCollection`, outside React, for these collections of the account. Used by sync. */
export function shownCollection(userId: string, collections: Collection[]): Collection | null {
  return chosenCollection(collections, stored(userId).current);
}

/** The account's recipes shared with others, if it shares any. */
export function sharedCollection(collections: Collection[] | null): Collection | null {
  return collections?.find((collection) => collection.others.length > 0) ?? null;
}

/**
 * The collections to switch between: the account's own default one is left out while it is empty and there is
 * another (after joining someone with all your recipes, it stays behind unseen), unless it is the one shown.
 */
export function visibleCollections(
  collections: Collection[] | null,
  counts: Map<string, number>,
  shownId: string | null,
): Collection[] {
  if (!collections) return [];
  const home = homeCollection(collections);
  return collections.filter(
    (collection) => collection !== home || collections.length === 1 || collection.id === shownId || (counts.get(collection.id) ?? 0) > 0,
  );
}

/** A set of recipes, named by the people in it: "Andreas & Lena", or "Just you"; a collection with a name of its own keeps it. */
export function spaceName(collection: Collection, t: ReturnType<typeof useLanguage>['t']): string {
  if (collection.name && !collection.isDefault) return collection.name;
  if (!collection.others.length) return t('spaces.justYou');
  const names = collection.others;
  return names.length === 1 ? names[0] : t('spaces.names', { first: names.slice(0, -1).join(', '), last: names[names.length - 1] });
}

/** The account's own default collection. */
export function homeCollection(collections: Collection[] | null): Collection | null {
  return collections?.find((collection) => collection.isDefault && collection.role === 'owner') ?? null;
}

export function canEdit(collection: Collection): boolean {
  return collection.role !== 'viewer';
}

/**
 * The default collection is named like the overview always was ("My recipes"), in the reader's language; someone
 * else's default collection after its owner ("Andreas's recipes").
 */
export function collectionName(collection: Collection, t: ReturnType<typeof useLanguage>['t']): string {
  if (collection.name) return collection.name;
  return collection.role === 'owner' || !collection.ownerName
    ? t('list.title')
    : t('collections.defaultOf', { name: collection.ownerName });
}

/** Names in a line, as people read them: "Lena", "Lena and Max", "Lena, Max and Tom". */
export function namesLine(names: string[], t: ReturnType<typeof useLanguage>['t']): string {
  if (names.length <= 1) return names[0] ?? '';
  return t('sharing.names', { first: names.slice(0, -1).join(', '), last: names[names.length - 1] });
}

/** Who a collection is shared with, for the line under its name: "With Lena", "From Max · you can view", "Only you". */
export function sharedLine(collection: Collection, t: ReturnType<typeof useLanguage>['t']): string {
  if (collection.role === 'owner') {
    return collection.others.length ? t('sharing.with', { names: namesLine(collection.others, t) }) : t('sharing.onlyYou');
  }
  const from = t('sharing.from', { name: collection.ownerName ?? '?' });
  return collection.role === 'viewer' ? `${from} · ${t('sharing.youView')}` : from;
}

type Row = {
  id: string;
  name: string | null;
  is_default: boolean;
  role: CollectionRole;
  owner_id: string;
  owner_name: string | null;
  others: string[] | null;
};

/** Who is who in each collection, for "Added by Lena". Null when they couldn't be loaded. */
async function fetchNames(): Promise<Map<string, Record<string, string>> | null> {
  const byCollection = new Map<string, Record<string, string>>();
  try {
    const { data, error } = await supabase().rpc('collection_names');
    if (error) throw error;
    for (const row of (data ?? []) as { collection_id: string; user_id: string; name: string }[]) {
      byCollection.set(row.collection_id, { ...byCollection.get(row.collection_id), [row.user_id]: row.name });
    }
  } catch (error) {
    console.warn('The names in the collections could not be loaded', error);
    return null;
  }
  return byCollection;
}

/**
 * Who added a recipe, in a collection shared with others: their name, or null for the account's own recipes, one in a
 * collection of its own alone, and anyone whose name isn't known.
 */
export function addedByName(
  recipe: Pick<Recipe, 'addedBy' | 'collectionId'>,
  collections: Collection[] | null,
  userId: string | null,
): string | null {
  if (!recipe.addedBy || !userId || recipe.addedBy === userId) return null;
  const collection = collections?.find((candidate) => candidate.id === recipe.collectionId);
  return collection?.names?.[recipe.addedBy] ?? null;
}

/**
 * Whether the account's own recipe is in a collection shared with others, where "added by you" tells it apart from
 * what the others added. A recipe not brought by sync yet has no `addedBy` and counts as the account's own.
 */
export function addedByYou(
  recipe: Pick<Recipe, 'addedBy' | 'collectionId'>,
  collections: Collection[] | null,
  userId: string | null,
): boolean {
  if (!userId || (recipe.addedBy && recipe.addedBy !== userId)) return false;
  const collection = collections?.find((candidate) => candidate.id === recipe.collectionId);
  return Boolean(collection && collection.others.length > 0);
}

/** The ids of the collections this device last knew of the account, before a sync fetches them again. */
export function knownCollectionIds(userId: string): string[] {
  return (stored(userId).collections ?? []).map((collection) => collection.id);
}

/** Fetches the account's collections (creating its default one the first time) and keeps them. Used by sync. */
export async function fetchCollections(userId: string): Promise<Collection[]> {
  const [{ data, error }, names] = await Promise.all([supabase().rpc('my_collections'), fetchNames()]);
  if (error) throw error;
  const collections = ((data ?? []) as Row[]).map((row) => ({
    id: row.id,
    name: row.name,
    isDefault: row.is_default,
    role: row.role,
    ownerId: row.owner_id,
    ownerName: row.owner_name,
    others: row.others ?? [],
    // Kept as they were when they couldn't be loaded
    names: names ? (names.get(row.id) ?? {}) : stored(userId).collections?.find((kept) => kept.id === row.id)?.names,
  }));
  update(userId, { collections });
  return collections;
}

/** The list as kept, after a change that only this device knows of (another collection was chosen to show). */
export function showCollection(userId: string, id: string | null) {
  update(userId, { current: id });
}

/** After signing out or deleting the account. */
export function forgetCollections(userId: string) {
  update(userId, { collections: null, current: null });
  cache.delete(userId);
}

function problem(error: { message?: string; name?: string } | null): CollectionProblem {
  const { message = '', name = '' } = error ?? {};
  if (message.includes('collection_limit')) return 'limit';
  if (/fetch|network|load failed/i.test(`${message} ${name}`)) return 'offline';
  console.warn('Changing a collection failed', message);
  return 'failed';
}

async function run(userId: string, call: () => PromiseLike<{ error: { message?: string; name?: string } | null }>) {
  try {
    const { error } = await call();
    if (error) return problem(error);
  } catch (error) {
    return problem(error as Error);
  }
  try {
    await fetchCollections(userId);
  } catch {
    // The change went through; the list catches up at the next sync
  }
  return null;
}

/** A new collection, which the overview then shows. Needs a connection, like every change to collections. */
export async function createCollection(userId: string, name: string): Promise<CollectionProblem | null> {
  const id = Crypto.randomUUID();
  const result = await run(userId, () => supabase().rpc('create_collection', { p_id: id, p_name: name.trim() }));
  if (!result) update(userId, { current: id });
  return result;
}

export async function renameCollection(userId: string, id: string, name: string): Promise<CollectionProblem | null> {
  return run(userId, () => supabase().rpc('rename_collection', { p_id: id, p_name: name.trim() }));
}

/** Deletes a collection of the account's own; its recipes move into the default collection (with the next sync). */
export async function deleteCollection(userId: string, id: string): Promise<CollectionProblem | null> {
  const result = await run(userId, () => supabase().rpc('delete_collection', { p_id: id }));
  if (!result && stored(userId).current === id) update(userId, { current: null });
  return result;
}

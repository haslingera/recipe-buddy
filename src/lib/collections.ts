import * as Crypto from 'expo-crypto';
import { useSyncExternalStore } from 'react';

import type { useLanguage } from '@/i18n';

import { useAccount } from './account';
import { supabase } from './supabase';

// Collections (phase 7): every recipe on an account is in one. A collection is what is shared with other people; an
// account starts with its own ("My recipes"). The list lives on the server (supabase/migrations) and is kept here per
// account, so the app shows it offline too. Signed out there are none: the app shows all recipes, as before.

export type CollectionRole = 'owner' | 'editor' | 'viewer';

export type Collection = {
  id: string;
  /** Null for the default collection until it is renamed: shown as "My recipes" in the reader's language. */
  name: string | null;
  isDefault: boolean;
  role: CollectionRole;
  ownerId: string;
};

/** What the overview shows: one collection, or every recipe of every collection. */
export type CollectionChoice = { kind: 'all' } | { kind: 'collection'; collection: Collection };

export type CollectionProblem = 'offline' | 'failed' | 'limit';

const listKey = (userId: string) => `collections.${userId}`;
const currentKey = (userId: string) => `collections.current.${userId}`;
const all = 'all';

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
  const fallback = collections?.find((collection) => collection.isDefault) ?? collections?.[0] ?? null;
  const chosen = collections?.find((collection) => collection.id === entry.current) ?? fallback;
  // "All recipes" only means something with more than one collection
  const choice: CollectionChoice | null = !collections
    ? null
    : entry.current === all && collections.length > 1
      ? { kind: 'all' }
      : chosen
        ? { kind: 'collection', collection: chosen }
        : null;

  return {
    userId,
    collections,
    choice,
    /** Where a new recipe goes: the collection shown, or the default one while all are shown. Null while signed out. */
    newRecipeCollection: choice?.kind === 'collection' && canEdit(choice.collection) ? choice.collection : fallback,
    choose: (id: string | 'all') => {
      if (userId) update(userId, { current: id });
    },
  };
}

export function canEdit(collection: Collection): boolean {
  return collection.role !== 'viewer';
}

/** The default collection is named like the overview always was ("My recipes"), in the reader's language. */
export function collectionName(collection: Collection, t: ReturnType<typeof useLanguage>['t']): string {
  return collection.name ?? t('list.title');
}

type Row = { id: string; name: string | null; is_default: boolean; role: CollectionRole; owner_id: string };

/** Fetches the account's collections (creating its default one the first time) and keeps them. Used by sync. */
export async function fetchCollections(userId: string): Promise<Collection[]> {
  const { data, error } = await supabase().rpc('my_collections');
  if (error) throw error;
  const collections = ((data ?? []) as Row[]).map((row) => ({
    id: row.id,
    name: row.name,
    isDefault: row.is_default,
    role: row.role,
    ownerId: row.owner_id,
  }));
  update(userId, { collections });
  return collections;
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

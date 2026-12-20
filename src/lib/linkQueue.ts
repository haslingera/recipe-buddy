// Links added without a connection: they wait on the overview and are read once there is one again. Each ends in the
// review form like any import; nothing is saved before that. Kept on this device only (`localStorage`).
import { router } from 'expo-router';
import { useEffect, useSyncExternalStore } from 'react';
import { AppState, Platform } from 'react-native';

import { useRecipeRepository } from '@/db';

import { importPhoto } from './importPhoto';
import { importedRecipe, requestImport, setPendingImport } from './linkImport';
import type { ImportedDraft } from './recipeImport/jsonLd';
import { allTags } from './tags';

export type QueuedLink = {
  id: string;
  url: string;
  addedAt: string;
  /**
   * waiting: for a connection; reading: being imported; ready: to review; failed: no recipe there (or not a page that
   * can be read); limit: today's imports are used up, so it is tried again tomorrow.
   */
  state: 'waiting' | 'reading' | 'ready' | 'failed' | 'limit';
  /** The import, once ready. */
  result?: { draft: ImportedDraft; sourceUrl: string };
  /** Why a failed link failed, where it isn't "no recipe": the site turns away apps. */
  failure?: 'blocked';
  /** The day the limit was reached (local, "2026-12-07"). */
  limitDay?: string;
};

const storageKey = 'linkQueue';
const listeners = new Set<() => void>();
let cache: QueuedLink[] | null = null;
const empty: QueuedLink[] = [];

function read(): QueuedLink[] {
  if (cache) return cache;
  try {
    const parsed = JSON.parse(localStorage.getItem(storageKey) ?? '[]') as unknown;
    cache = Array.isArray(parsed) ? (parsed as QueuedLink[]) : [];
  } catch {
    cache = [];
  }
  return cache;
}

function write(links: QueuedLink[]) {
  cache = links;
  try {
    localStorage.setItem(storageKey, JSON.stringify(links));
  } catch {
    // Storage unavailable: the list still holds until the app restarts
  }
  listeners.forEach((listener) => listener());
}

function change(id: string, update: Partial<QueuedLink>) {
  write(read().map((link) => (link.id === id ? { ...link, ...update } : link)));
}

function today(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

/** Puts a link on the list, to be read once there is a connection. The same link twice is there once. */
export function queueLink(url: string, id: string) {
  const links = read();
  if (links.some((link) => link.url === url && link.state !== 'failed')) return;
  write([{ id, url, addedAt: new Date().toISOString(), state: 'waiting' }, ...links]);
}

// Set when the Add page put a link on the list, so the overview says so once it shows
let toastDue = false;

export function setQueuedToast() {
  toastDue = true;
}

export function takeQueuedToast(): boolean {
  const due = toastDue;
  toastDue = false;
  return due;
}

export function removeQueuedLink(id: string) {
  write(read().filter((link) => link.id !== id));
}

/** The links on the list, newest first. */
export function useQueuedLinks(): QueuedLink[] {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    read,
    () => empty,
  );
}

let running = false;

/** Reads every link that is due: waiting ones, and those held by yesterday's limit. Stops at the first sign of no connection. */
async function runQueue(tags: () => Promise<string[]>) {
  if (running) return;
  running = true;
  try {
    // One left half read when the app was closed is waiting again
    for (const link of read()) if (link.state === 'reading') change(link.id, { state: 'waiting' });
    for (const link of read()) {
      const due = link.state === 'waiting' || (link.state === 'limit' && link.limitDay !== today());
      if (!due) continue;
      change(link.id, { state: 'reading' });
      const result = await requestImport(link.url, await tags());
      if (!read().some((other) => other.id === link.id)) continue;
      if (!('error' in result)) change(link.id, { state: 'ready', result });
      else if (result.error === 'offline' || result.error === 'unavailable' || result.error === 'unreachable') {
        change(link.id, { state: 'waiting' });
        if (result.error === 'offline') break;
      } else if (result.error === 'limit') change(link.id, { state: 'limit', limitDay: today() });
      else change(link.id, { state: 'failed', ...(result.error === 'blocked' ? { failure: 'blocked' as const } : {}) });
    }
  } finally {
    running = false;
  }
}

/** How often waiting links are tried while the overview is open. */
const retryEvery = 30_000;

/** Reads the waiting links while the overview is open: now, when the app comes back, when the connection returns. */
export function useLinkQueueRunner(enabled = true) {
  const repository = useRecipeRepository();
  const links = useQueuedLinks();
  const due = enabled && links.some((link) => link.state === 'waiting' || link.state === 'limit');
  useEffect(() => {
    if (!due) return;
    const run = () => runQueue(async () => allTags(await repository.list()));
    run();
    const timer = setInterval(run, retryEvery);
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active') run();
    });
    const online = Platform.OS === 'web' && typeof window !== 'undefined' ? run : null;
    if (online) window.addEventListener('online', online);
    return () => {
      clearInterval(timer);
      appState.remove();
      if (online) window.removeEventListener('online', online);
    };
  }, [due, repository]);
}

/** Opens a link that is ready in the review form. It leaves the list once the recipe is saved. */
export async function openQueuedLink(link: QueuedLink) {
  if (!link.result) return;
  const { draft, sourceUrl } = link.result;
  const photo = draft.imageUrl ? await importPhoto(draft.imageUrl) : null;
  const { recipe, fills } = importedRecipe(draft, sourceUrl);
  setPendingImport({ recipe, fills, photo, queued: link.id });
  router.push('/recipe/new?from=import');
}

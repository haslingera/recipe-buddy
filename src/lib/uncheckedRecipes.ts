// Recipes saved from the browser extension without the review form, until they are opened once: the list says "Not checked
// yet", as RecipeBuddy may have filled in something. Kept on this device only (the browser that saved them): it is a
// reminder to the person who saved it, not something about the recipe.
import { useSyncExternalStore } from 'react';
import { Platform } from 'react-native';

const storageKey = 'recipes.unchecked';
/** Deleted recipes stay in the list, as nothing asks for them again: the oldest go. */
const most = 200;
const listeners = new Set<() => void>();

function read(): string[] {
  try {
    const ids: unknown = JSON.parse(localStorage.getItem(storageKey) ?? '[]');
    return Array.isArray(ids) ? ids.filter((id): id is string => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

let current: string[] | null = null;
const ids = () => (current ??= read());

function write(next: string[]) {
  current = next;
  try {
    if (next.length) localStorage.setItem(storageKey, JSON.stringify(next));
    else localStorage.removeItem(storageKey);
  } catch {
    // Without storage the reminder lasts until the app is closed
  }
  listeners.forEach((listener) => listener());
}

// The extension saves in a tab of its own, so the list may be open in another
if (Platform.OS === 'web' && typeof window !== 'undefined') {
  window.addEventListener('storage', () => {
    current = null;
    listeners.forEach((listener) => listener());
  });
}

export function markUnchecked(id: string) {
  // Read again: another tab may have added one since
  write([...read().filter((other) => other !== id), id].slice(-most));
}

/** The recipe was opened. */
export function markChecked(id: string) {
  if (ids().includes(id)) write(read().filter((other) => other !== id));
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

const none: string[] = [];

/** The ids of the recipes not opened since they were saved. */
export function useUncheckedRecipes(): string[] {
  return useSyncExternalStore(subscribe, ids, () => none);
}

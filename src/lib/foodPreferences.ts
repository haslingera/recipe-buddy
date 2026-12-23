// What the person eats (Settings › Food preferences): a diet, things always left out, things they don't like. Theirs
// alone: kept on the device and, with an account, on it (`food_preferences`, readable only by its owner), so all their
// devices have it. The people they cook with never see it. What it is for: `src/lib/diet/diet.ts`.
import { useSyncExternalStore } from 'react';
import { Platform } from 'react-native';

import { noPreferences, preferencesFrom, type FoodPreferences } from './diet/diet';
import { supabase } from './supabase';

const storageKey = 'foodPreferences';

type Stored = {
  preferences: FoodPreferences;
  /** When they were last changed, by the device's clock; null while they never were. The newer change wins. */
  updatedAt: string | null;
  /** The account they were last the same as, and what they were then: another account's own go before them. */
  account?: string;
};

const nothing: Stored = { preferences: noPreferences, updatedAt: null };
const listeners = new Set<() => void>();

function read(): Stored {
  try {
    const stored = JSON.parse(localStorage.getItem(storageKey) ?? 'null') as Partial<Stored> | null;
    if (!stored) return nothing;
    return {
      preferences: preferencesFrom(stored.preferences),
      updatedAt: typeof stored.updatedAt === 'string' ? stored.updatedAt : null,
      ...(typeof stored.account === 'string' ? { account: stored.account } : {}),
    };
  } catch {
    return nothing;
  }
}

let current: Stored | null = null;
const now = () => (current ??= read());

function write(next: Stored) {
  current = next;
  try {
    localStorage.setItem(storageKey, JSON.stringify(next));
  } catch {
    // Without storage they apply until the app is closed
  }
  listeners.forEach((listener) => listener());
}

// Changed in another tab
if (Platform.OS === 'web' && typeof window !== 'undefined') {
  window.addEventListener('storage', () => {
    current = null;
    listeners.forEach((listener) => listener());
  });
}

const changes = new Set<() => void>();
/** Calls back when the person changes them here (not when the account brings them), to sync. */
export function onPreferencesChanged(callback: () => void) {
  changes.add(callback);
  return () => {
    changes.delete(callback);
  };
}

export function setFoodPreferences(change: Partial<FoodPreferences>) {
  // Always after the change before it, also where that came from a device whose clock is ahead
  const before = Date.parse(now().updatedAt ?? '') || 0;
  write({ ...now(), preferences: { ...now().preferences, ...change }, updatedAt: new Date(Math.max(Date.now(), before + 1)).toISOString() });
  changes.forEach((callback) => callback());
}

export function useFoodPreferences(): FoodPreferences {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    () => now().preferences,
    // Rendered on the server (web): nothing set, until the browser takes over
    () => noPreferences,
  );
}

/**
 * As soon as someone is signed in, before anything syncs: what another account's person eats goes, so what is chosen
 * from here on is this account's.
 */
export function startFoodPreferences(userId: string) {
  const here = now();
  if (here.account ? here.account !== userId : !here.updatedAt) write({ preferences: noPreferences, updatedAt: null, account: userId });
}

/** After the account was deleted: they stay on the device, and go with the next account, like the recipes. */
export function releaseFoodPreferences() {
  write({ preferences: now().preferences, updatedAt: now().updatedAt });
}

/**
 * Brings the device and the account together, as a part of sync. On the account they were with before, the newer change
 * wins; the first time with one, what that account has goes first. Never another person's: `startFoodPreferences`. A failure is only noted: it never holds up the recipes, and
 * the next sync tries again.
 */
export async function syncFoodPreferences(userId: string): Promise<void> {
  try {
    startFoodPreferences(userId);
    const { data, error } = await supabase().from('food_preferences').select('data, updated_at').maybeSingle();
    if (error) throw error;
    const row = data as { data: unknown; updated_at: string } | null;
    const here = now();
    const theirs = row ? new Date(row.updated_at).toISOString() : null;
    const known = here.account === userId;
    if (theirs && (!known || !here.updatedAt || theirs > here.updatedAt)) {
      write({ preferences: preferencesFrom(row!.data), updatedAt: theirs, account: userId });
      return;
    }
    if (here.updatedAt && here.updatedAt !== theirs) {
      const { error: saveError } = await supabase().rpc('save_food_preferences', { p_data: here.preferences, p_updated_at: here.updatedAt });
      if (saveError) throw saveError;
    }
    if (!known) write({ ...now(), account: userId });
  } catch (error) {
    console.warn('The food preferences could not be synced', (error as { message?: string } | null)?.message ?? error);
  }
}

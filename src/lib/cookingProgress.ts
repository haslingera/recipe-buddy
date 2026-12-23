// Where someone is with a recipe while cooking it: the ticked ingredients, what was swapped, the servings
// shown and cooking mode. Kept on this device (`localStorage`, never synced), so going to the grocery list and back, or the app closing, loses
// nothing. It goes by itself 3 hours after the last change unless a timer of the recipe is still there, when the
// recipe is edited (it was made for what it was), and with "Start over" in the recipe's menu.
import { useCallback, useMemo, useState, useSyncExternalStore } from 'react';

import { empty, hasProgress, keepFor, liveProgress, type Progress, type ProgressView } from './cookingProgressRules';
import { allTimers, stopRecipeTimers, useTimers } from './timers';

export * from './cookingProgressRules';

// The store

const storageKey = 'cooking.progress';
const listeners = new Set<() => void>();
let cache: Record<string, Progress> | null = null;

function read(): Record<string, Progress> {
  if (cache) return cache;
  try {
    const parsed = JSON.parse(localStorage.getItem(storageKey) ?? '{}') as unknown;
    cache = parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? (parsed as Record<string, Progress>) : {};
  } catch {
    cache = {};
  }
  return cache;
}

function write(all: Record<string, Progress>) {
  // What has run out is dropped on the way, so the store never grows
  const now = Date.now();
  cache = Object.fromEntries(Object.entries(all).filter(([, progress]) => now - progress.touchedAt <= keepFor * 8));
  try {
    localStorage.setItem(storageKey, JSON.stringify(cache));
  } catch {
    // Storage unavailable: it still holds until the app restarts
  }
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Forgets a recipe's progress and stops its timers. */
export function startOver(recipeId: string) {
  const { [recipeId]: _gone, ...rest } = read();
  write(rest);
  stopRecipeTimers(recipeId);
}

/** The moment a recipe's page opened, and whether a timer of the recipe was there then. */
const opening = (recipeId: string | null) => ({
  recipeId,
  at: Date.now(),
  hadTimer: allTimers().some((timer) => timer.recipeId === recipeId),
});

/**
 * Whether its progress ran out is decided once, as the page opens: stopping the timer that kept it must not take the
 * ticks and the servings away in front of the person, nor may a new timer bring old ones back.
 */
function useOpening(recipeId: string | null) {
  const [opened, setOpened] = useState(() => opening(recipeId));
  if (opened.recipeId === recipeId) return opened;
  const next = opening(recipeId);
  setOpened(next);
  return next;
}

/**
 * Whether there is something to start over: progress kept for the recipe as it is now (`stamp`), or a timer of it. Only
 * that is followed, so a page that asks renders when the answer changes, not with every tick.
 */
export function useStarted(recipeId: string | null, stamp: string): boolean {
  const timers = useTimers();
  const opened = useOpening(recipeId);
  const hasTimer = timers.some((timer) => timer.recipeId === recipeId);
  const started = () => {
    const saved = recipeId ? liveProgress(read()[recipeId], stamp, opened.at, opened.hadTimer) : null;
    return hasTimer || (saved !== null && hasProgress(saved));
  };
  return useSyncExternalStore(subscribe, started, () => false);
}

/**
 * The progress of a recipe and a way to change it. With a `recipeId` it is kept (the recipe page); without one it
 * lasts only while the page is open (a recipe someone sent). `stamp` is the recipe as it is now; `initial` is how a
 * fresh one starts (the screen atlas opens it cooking).
 */
export function useCookingProgress(recipeId: string | null, stamp: string, initial: Pick<Partial<ProgressView>, 'cooking' | 'ticks'> = {}): [ProgressView, (update: Partial<ProgressView>) => void] {
  const all = useSyncExternalStore(subscribe, read, () => ({}) as Record<string, Progress>);
  const [local, setLocal] = useState<{ stamp: string; view: ProgressView } | null>(null);
  const opened = useOpening(recipeId);
  const saved = recipeId ? liveProgress(all[recipeId], stamp, opened.at, opened.hadTimer) : null;
  const initialCooking = initial.cooking ?? false;
  // The atlas's ticked ingredients: kept from the first render, so a new object each render changes nothing
  const [initialTicks] = useState(() => initial.ticks ?? empty.ticks);
  const view: ProgressView = useMemo(() => {
    const fresh = { ...empty, cooking: initialCooking, ticks: initialTicks };
    if (recipeId) return saved ? { ticks: saved.ticks, swaps: saved.swaps ?? empty.swaps, servings: saved.servings, cooking: saved.cooking } : fresh;
    return local?.stamp === stamp ? local.view : fresh;
  }, [recipeId, saved, local, stamp, initialCooking, initialTicks]);
  const change = useCallback(
    (update: Partial<ProgressView>) => {
      const next = { ...view, ...update };
      if (recipeId) write({ ...read(), [recipeId]: { ...next, stamp, touchedAt: Date.now() } });
      else setLocal({ stamp, view: next });
    },
    [recipeId, stamp, view],
  );
  return [view, change];
}

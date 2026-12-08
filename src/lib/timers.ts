// Cooking timers, started from a time in a step while cooking (src/lib/stepTimes.ts). They are kept on this device
// (`localStorage`) by when they end, so they keep counting while the app is closed and are right when it opens again.
// Each running one has an alert at its end (src/lib/timerAlerts.ts) for when the app isn't open; while it is, the
// alarm (src/components/recipe/TimerAlarm.tsx) rings.
import { useSyncExternalStore } from 'react';

import { addMinute, addRest, pause, resume, type CookingTimer } from './cookingTimer';
import { cancelTimerAlert, scheduleTimerAlert } from './timerAlerts';

export * from './cookingTimer';

const storageKey = 'cooking.timers';
const listeners = new Set<() => void>();
let cache: CookingTimer[] | null = null;
const none: CookingTimer[] = [];

function read(): CookingTimer[] {
  if (cache) return cache;
  try {
    const parsed = JSON.parse(localStorage.getItem(storageKey) ?? '[]') as unknown;
    cache = Array.isArray(parsed) ? (parsed as CookingTimer[]) : [];
  } catch {
    cache = [];
  }
  return cache;
}

function write(timers: CookingTimer[]) {
  cache = timers;
  try {
    localStorage.setItem(storageKey, JSON.stringify(timers));
  } catch {
    // Storage unavailable: the timers still run until the app restarts
  }
  listeners.forEach((listener) => listener());
}

export function subscribeTimers(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function allTimers(): CookingTimer[] {
  return read();
}

/** Every timer, oldest first. */
export function useTimers(): CookingTimer[] {
  return useSyncExternalStore(subscribeTimers, read, () => none);
}

/** Changes one timer and moves its alert along: a running one rings when it ends, a paused one not at all. */
function update(id: string, change: (timer: CookingTimer, now: number) => CookingTimer) {
  const now = Date.now();
  const timers = read();
  const timer = timers.find((each) => each.id === id);
  if (!timer) return;
  const next = change(timer, now);
  write(timers.map((each) => (each.id === id ? next : each)));
  cancelTimerAlert(id);
  if (next.endsAt !== null && next.endsAt > now) scheduleTimerAlert(next);
}

export function startTimer(timer: CookingTimer) {
  // One timer per step: starting it again while it runs changes nothing
  if (read().some((each) => each.recipeId === timer.recipeId && each.step === timer.step)) return;
  write([...read(), timer]);
  scheduleTimerAlert(timer);
}

export function stopTimer(id: string) {
  write(read().filter((timer) => timer.id !== id));
  cancelTimerAlert(id);
}

/** Stops every timer of a recipe (starting it over). */
export function stopRecipeTimers(recipeId: string) {
  read()
    .filter((timer) => timer.recipeId === recipeId)
    .forEach((timer) => stopTimer(timer.id));
}

export const timerActions = {
  pause: (id: string) => update(id, pause),
  resume: (id: string) => update(id, resume),
  addMinute: (id: string) => update(id, addMinute),
  addRest: (id: string) => update(id, addRest),
  stop: stopTimer,
};

// The time now, for what shows a running timer: one shared clock that ticks four times a second while anything
// listens, and not at all otherwise
let now = Date.now();
const tickers = new Set<() => void>();
let ticking: ReturnType<typeof setInterval> | undefined;

function subscribeNow(listener: () => void) {
  tickers.add(listener);
  if (!ticking) {
    now = Date.now();
    ticking = setInterval(() => {
      now = Date.now();
      tickers.forEach((each) => each());
    }, 250);
  }
  return () => {
    tickers.delete(listener);
    if (!tickers.size && ticking) {
      clearInterval(ticking);
      ticking = undefined;
    }
  };
}

const still = () => () => {};

/** The time now (ms), moving while `active` (a running timer is shown); without, the last tick, which is enough for timers that are paused or up. */
export function useNow(active: boolean): number {
  return useSyncExternalStore(active ? subscribeNow : still, () => now, () => 0);
}

// Which timers can be seen where they are (in their step, on the recipe page), so no chip stands for them too
let inView: ReadonlySet<string> = new Set();
const viewListeners = new Set<() => void>();

export function setTimersInView(ids: ReadonlySet<string>) {
  if (ids.size === inView.size && [...ids].every((id) => inView.has(id))) return;
  inView = ids;
  viewListeners.forEach((listener) => listener());
}

export function useTimersInView(): ReadonlySet<string> {
  return useSyncExternalStore(
    (listener) => {
      viewListeners.add(listener);
      return () => viewListeners.delete(listener);
    },
    () => inView,
    () => inView,
  );
}

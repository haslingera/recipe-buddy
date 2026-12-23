// Cooking timers, started from a time in a step while cooking (src/lib/stepTimes.ts). They are kept on this device
// (`localStorage`) by when they end, so they keep counting while the app is closed and are right when it opens again.
// Each running one has an alert at its end (src/lib/timerAlerts.ts) for when the app isn't open; while it is, the
// alarm (src/components/recipe/TimerAlarm.tsx) rings.
import { useMemo, useSyncExternalStore } from 'react';

import { addMinute, addRest, pause, remaining, resume, type CookingTimer } from './cookingTimer';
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

// The clock of the running timers: one for the whole app, looking four times a second while anything listens, and not at
// all otherwise. What shows a timer renders only when what it shows changes: a new second, or the timer being up
let now = Date.now();
const tickers = new Set<() => void>();
let ticking: ReturnType<typeof setInterval> | undefined;

/** Calls `listener` four times a second. For what has to look at the time without showing it; see `useTimerNow`. */
export function subscribeNow(listener: () => void) {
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

/** The clock as these running timers show it: the same time until one of them shows another second. */
function clockFor(running: readonly CookingTimer[]) {
  let shown: string | null = null;
  let at = 0;
  return () => {
    const seconds = running.map((timer) => Math.ceil(remaining(timer, now) / 1000)).join();
    if (seconds !== shown) {
      shown = seconds;
      at = now;
    }
    return at;
  };
}

/**
 * The time (ms) to show these timers at. It moves on when one of them shows another second or is up, not in between: a
 * timer that is up, or paused, renders nothing however long it stays. `timers` stays the same object between renders.
 */
export function useTimerNow(timers: CookingTimer | readonly CookingTimer[] | undefined): number {
  const running = useMemo(() => (timers === undefined ? [] : 'id' in timers ? [timers] : timers).filter((timer) => timer.endsAt !== null), [timers]);
  const read = useMemo(() => clockFor(running), [running]);
  return useSyncExternalStore(running.length ? subscribeNow : still, read, () => 0);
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

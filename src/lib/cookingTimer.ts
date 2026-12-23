// A cooking timer and its arithmetic: it is kept by when it ends, so it keeps counting while the app is closed. Pure,
// so it is tested with `npm test`; the timers themselves are kept in src/lib/timers.ts.

/** How long a timer that is up rings while the app is open (ms); see src/lib/timerAlarm.ts. */
export const ringFor = 120_000;

export type CookingTimer = {
  id: string;
  recipeId: string;
  recipeTitle: string;
  /** The step it was started from, from 0. */
  step: number;
  /** The time as the step gives it ("8–10 minutes"). */
  label: string;
  /** When it ends (ms since 1970) while it runs; null while paused. */
  endsAt: number | null;
  /** While paused: what is left (ms). */
  left: number;
  /** How long this round is (ms), for the ring: the time given, plus every minute added. */
  total: number;
  /** The rest of a range still to come after the time is up (ms): "8–10 minutes" has 2 minutes. 0 without one. */
  rest: number;
  startedAt: number;
  /** What its notification says, in the app's language when it was started (it is scheduled outside the screens). */
  alert: TimerAlertTexts;
};

export type TimerAlertTexts = {
  /** "Shakshuka" */
  title: string;
  /** "Step 4: time to check" */
  body: string;
  /** The name of the timers' notification channel in Android's settings. */
  channel: string;
};

const minute = 60_000;

/** What is left of it now (ms), never below 0. */
export function remaining(timer: CookingTimer, now: number): number {
  return Math.max(0, timer.endsAt === null ? timer.left : timer.endsAt - now);
}

export function isDone(timer: CookingTimer, now: number): boolean {
  return remaining(timer, now) === 0;
}

/** How far it has come, 0 to 1, for its ring. */
export function progress(timer: CookingTimer, now: number): number {
  return timer.total ? 1 - remaining(timer, now) / timer.total : 1;
}

/** "7:42", "1:05:00": what is left, rounded up to the second, so it shows 0:00 only once it is up. */
export function formatLeft(ms: number): string {
  const seconds = Math.ceil(ms / 1000);
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const rest = String(seconds % 60).padStart(2, '0');
  return hours ? `${hours}:${String(minutes).padStart(2, '0')}:${rest}` : `${minutes}:${rest}`;
}

export function newTimer(
  input: { id: string; recipeId: string; recipeTitle: string; step: number; label: string; seconds: number; maxSeconds: number; alert: TimerAlertTexts },
  now: number,
): CookingTimer {
  const total = input.seconds * 1000;
  return {
    id: input.id,
    recipeId: input.recipeId,
    recipeTitle: input.recipeTitle,
    step: input.step,
    label: input.label,
    endsAt: now + total,
    left: total,
    total,
    rest: Math.max(0, (input.maxSeconds - input.seconds) * 1000),
    startedAt: now,
    alert: input.alert,
  };
}

/** One more minute: on a running timer added to what is left, on one that is up a new minute from now. */
export function addMinute(timer: CookingTimer, now: number): CookingTimer {
  if (isDone(timer, now)) return { ...timer, endsAt: now + minute, left: minute, total: minute, rest: 0 };
  if (timer.endsAt === null) return { ...timer, left: timer.left + minute, total: timer.total + minute };
  return { ...timer, endsAt: timer.endsAt + minute, total: timer.total + minute };
}

/** Once it is up, the rest of its range ("+2 min" after "8–10 minutes"). */
export function addRest(timer: CookingTimer, now: number): CookingTimer {
  if (!timer.rest) return timer;
  return { ...timer, endsAt: now + timer.rest, left: timer.rest, total: timer.rest, rest: 0 };
}

export function pause(timer: CookingTimer, now: number): CookingTimer {
  if (timer.endsAt === null || isDone(timer, now)) return timer;
  return { ...timer, endsAt: null, left: timer.endsAt - now };
}

export function resume(timer: CookingTimer, now: number): CookingTimer {
  if (timer.endsAt !== null) return timer;
  return { ...timer, endsAt: now + timer.left };
}

/**
 * The order of the small timers at the bottom: as the steps come, so they never swap places while counting down. With
 * several recipes, the recipe whose first timer started first comes first.
 */
export function byStep(timers: CookingTimer[]): CookingTimer[] {
  const first = new Map<string, number>();
  for (const timer of timers) first.set(timer.recipeId, Math.min(first.get(timer.recipeId) ?? Infinity, timer.startedAt));
  return [...timers].sort(
    (a, b) => first.get(a.recipeId)! - first.get(b.recipeId)! || a.recipeId.localeCompare(b.recipeId) || a.step - b.step,
  );
}


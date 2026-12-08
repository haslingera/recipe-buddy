// A step of a recipe to bring into view: set when a timer's chip or notification is tapped, read by the recipe page,
// which scrolls to it once it is there (or at once, when it is already open).
import { useSyncExternalStore } from 'react';

export type StepTarget = { recipeId: string; step: number; at: number };

let target: StepTarget | null = null;
const listeners = new Set<() => void>();

export function setStepTarget(recipeId: string, step: number) {
  target = { recipeId, step, at: Date.now() };
  listeners.forEach((listener) => listener());
}

/** Once the page has scrolled there. */
export function clearStepTarget() {
  target = null;
  listeners.forEach((listener) => listener());
}

export function useStepTarget(recipeId: string): StepTarget | null {
  const current = useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => target,
    () => null,
  );
  return current?.recipeId === recipeId ? current : null;
}

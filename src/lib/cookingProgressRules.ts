// When a recipe's cooking progress (src/lib/cookingProgress.ts) still counts. Pure, so it is tested with `npm test`.

import type { Swap } from './substitutes';

export type Progress = {
  /** What the recipe was when it was made (see RecipeView's stamp); another means it was edited since. */
  stamp: string;
  ticks: Record<number, boolean>;
  /** What is cooked with instead of an ingredient, by its place in the list; missing in progress kept before there were any. */
  swaps?: Record<number, Swap>;
  servings: number | null;
  cooking: boolean;
  touchedAt: number;
};

export type ProgressView = Pick<Progress, 'ticks' | 'servings' | 'cooking'> & { swaps: Record<number, Swap> };

/** How long it stays after the last change, with no timer of the recipe running. */
export const keepFor = 3 * 60 * 60 * 1000;

export const empty: ProgressView = { ticks: {}, swaps: {}, servings: null, cooking: false };

/** The progress that still counts for a recipe as it is now, or null to start fresh. Pure, so it is tested. */
export function liveProgress(saved: Progress | undefined, stamp: string, now: number, hasTimer: boolean): Progress | null {
  if (!saved || saved.stamp !== stamp) return null;
  if (!hasTimer && now - saved.touchedAt > keepFor) return null;
  return saved;
}

/** Whether there is anything to start over from. */
export function hasProgress(view: Omit<ProgressView, 'swaps'> & Pick<Progress, 'swaps'>): boolean {
  return view.cooking || Object.keys(view.swaps ?? {}).length > 0 || view.servings !== null || Object.values(view.ticks).some(Boolean);
}

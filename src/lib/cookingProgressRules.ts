// When a recipe's cooking progress (src/lib/cookingProgress.ts) still counts. Pure, so it is tested with `npm test`.

export type Progress = {
  /** What the recipe was when it was made (see RecipeView's stamp); another means it was edited since. */
  stamp: string;
  ticks: Record<number, boolean>;
  servings: number | null;
  cooking: boolean;
  touchedAt: number;
};

export type ProgressView = Pick<Progress, 'ticks' | 'servings' | 'cooking'>;

/** How long it stays after the last change, with no timer of the recipe running. */
export const keepFor = 3 * 60 * 60 * 1000;

export const empty: ProgressView = { ticks: {}, servings: null, cooking: false };

/** The progress that still counts for a recipe as it is now, or null to start fresh. Pure, so it is tested. */
export function liveProgress(saved: Progress | undefined, stamp: string, now: number, hasTimer: boolean): Progress | null {
  if (!saved || saved.stamp !== stamp) return null;
  if (!hasTimer && now - saved.touchedAt > keepFor) return null;
  return saved;
}

/** Whether there is anything to start over from. */
export function hasProgress(view: ProgressView): boolean {
  return view.cooking || view.servings !== null || Object.values(view.ticks).some(Boolean);
}

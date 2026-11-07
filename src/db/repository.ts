import type { Recipe, RecipeInput } from '@/types/recipe';

/**
 * Storage-agnostic access to recipes. iOS and Android implement it with SQLite (`index.tsx`),
 * the web with IndexedDB (`index.web.tsx`). Both must behave the same.
 */
export type RecipeRepository = {
  /** Newest change first. */
  list: () => Promise<Recipe[]>;
  get: (id: string) => Promise<Recipe | null>;
  /** Returns the new recipe's id. */
  create: (input: RecipeInput) => Promise<string>;
  update: (id: string, input: RecipeInput) => Promise<void>;
  remove: (id: string) => Promise<void>;
  /** Called after any change, including changes made in other browser tabs. Returns an unsubscribe function. */
  subscribe: (listener: () => void) => () => void;
};

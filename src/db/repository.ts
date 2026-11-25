import type { Recipe, RecipeInput } from '@/types/recipe';

/** A picked photo, already cropped to 4:3: a file on iOS and Android, a blob address on the web. */
export type PhotoFile = { uri: string };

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
  /** Deletes the old photo when `imagePath` changed. */
  update: (id: string, input: RecipeInput) => Promise<void>;
  /** Also deletes the recipe's photo. */
  remove: (id: string) => Promise<void>;
  /** Stores a photo and returns the `imagePath` to save on a recipe. A replaced photo is deleted by `update`. */
  savePhoto: (photo: PhotoFile) => Promise<string>;
  /** Where to load a stored photo from, or null if it is gone. */
  photoUrl: (imagePath: string) => Promise<string | null>;
  /** Called after any change, including changes made in other browser tabs. Returns an unsubscribe function. */
  subscribe: (listener: () => void) => () => void;
};

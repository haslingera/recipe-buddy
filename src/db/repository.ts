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
  /** Also deletes the recipe's photo. A recipe that is on the account is kept as a delete mark until sync passes it on. */
  remove: (id: string) => Promise<void>;
  /** Stores a photo and returns the `imagePath` to save on a recipe. A replaced photo is deleted by `update`. */
  savePhoto: (photo: PhotoFile) => Promise<string>;
  /** Where to load a stored photo from, or null if it is gone. */
  photoUrl: (imagePath: string) => Promise<string | null>;
  /** Called after any change, including changes made in other browser tabs. Returns an unsubscribe function. */
  subscribe: (listener: () => void) => () => void;
  /** What sync needs. Screens never use it. */
  sync: SyncStore;
};

/** A recipe as sync sees it: deleted ones are kept as a mark (`deletedAt`) until the account has it too. */
export type SyncRecipe = Recipe & { deletedAt: string | null };

/**
 * The bookkeeping behind sync. Every local change marks its recipe as changed; sync uploads those and marks them done.
 * Recipes from the account come in through `applyRemote`, and the most recent change wins.
 */
export type SyncStore = {
  /** Recipes changed since they were last uploaded, delete marks included. */
  changed: () => Promise<SyncRecipe[]>;
  /** The upload of this version went through. A recipe changed again since then stays changed; a delete mark goes. */
  markUploaded: (id: string, updatedAt: string) => Promise<void>;
  /**
   * Takes a recipe from the account unless this device has a newer change of it. Its photo must already be stored
   * (`storePhoto`). Returns whether it was taken.
   */
  applyRemote: (recipe: SyncRecipe) => Promise<boolean>;
  /** After signing out: every recipe counts as changed and as not on any account, and delete marks go. */
  forgetAccount: () => Promise<void>;
  /** A stored photo's bytes, for the upload. */
  photoBytes: (imagePath: string) => Promise<Uint8Array | null>;
  hasPhoto: (imagePath: string) => Promise<boolean>;
  /** Stores a downloaded photo under the account's `imagePath`. */
  storePhoto: (imagePath: string, bytes: Uint8Array) => Promise<void>;
};

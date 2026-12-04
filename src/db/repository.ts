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
  /** Returns the new recipe's id. `collectionId` is null while signed out. */
  create: (input: RecipeInput, collectionId: string | null) => Promise<string>;
  /** Deletes the old photo when `imagePath` changed. */
  update: (id: string, input: RecipeInput) => Promise<void>;
  /** Puts the recipe into another collection. */
  move: (id: string, collectionId: string) => Promise<void>;
  /** A copy of the recipe (with a copy of its photo) in a collection. Returns the copy's id. */
  copy: (id: string, collectionId: string) => Promise<string | null>;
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
  /**
   * Before an upload, with the collections the account may add to: a changed recipe in no collection yet goes into the
   * default one; a changed recipe in a collection the account doesn't have (signed in to another account) or may only
   * view becomes a new recipe there, under a new id. Delete marks of such recipes go. Returns how many were moved so.
   */
  adopt: (defaultId: string, known: string[]) => Promise<number>;
  /**
   * After a download: unchanged recipes of collections the account is no longer in (deleted, or left) go from this
   * device, with their photos (unless another recipe uses the same photo).
   */
  dropOutside: (known: string[]) => Promise<void>;
  /**
   * After signing out: every recipe counts as changed and as not on any account, and delete marks go. Recipes keep
   * their collection, so signing in to the same account again finds them in place.
   */
  forgetAccount: () => Promise<void>;
  /** A stored photo's bytes, for the upload. */
  photoBytes: (imagePath: string) => Promise<Uint8Array | null>;
  hasPhoto: (imagePath: string) => Promise<boolean>;
  /** Stores a downloaded photo under the account's `imagePath`. */
  storePhoto: (imagePath: string, bytes: Uint8Array) => Promise<void>;
};

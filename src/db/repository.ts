import type { TagChange } from '@/lib/tags';
import type { Cookbook, CookbookInput, GroceryInput, GroceryItem, GroceryPlace, Recipe, RecipeInput } from '@/types/recipe';

/** A picked photo, already cropped to 4:3: a file on iOS and Android, a blob address on the web. */
export type PhotoFile = { uri: string };

/**
 * Storage-agnostic access to recipes. iOS and Android implement it with SQLite (`index.tsx`),
 * the web with IndexedDB (`index.web.tsx`). Both must behave the same.
 */
/**
 * What a change touched: the grocery list, or the recipes and everything around them (cookbooks, translations). A change
 * that touches both, or that sync made of everything (dropping what an account no longer has), is both.
 */
export type RepositoryChange = 'recipes' | 'groceries';

export type RecipeRepository = {
  /** Newest change first. The same list for everyone until something changes (`recipeList.ts`), so never change it. */
  list: () => Promise<Recipe[]>;
  get: (id: string) => Promise<Recipe | null>;
  /** Returns the new recipe's id. `collectionId` is null while signed out. */
  create: (input: RecipeInput, collectionId: string | null) => Promise<string>;
  /** Deletes the old photo when `imagePath` changed. */
  update: (id: string, input: RecipeInput) => Promise<void>;
  /** Puts the recipe into another collection. It leaves its cookbooks, which belong to the collection it left. */
  move: (id: string, collectionId: string) => Promise<void>;
  /** A copy of the recipe (with a copy of its photo) in a collection, in none of its cookbooks. Returns the copy's id. */
  copy: (id: string, collectionId: string) => Promise<string | null>;
  /** Also deletes the recipe's photo. A recipe that is on the account is kept as a delete mark until sync passes it on. */
  remove: (id: string) => Promise<void>;
  /**
   * Stores what a translation found: the recipe's language and its translations. Only if the recipe is still the
   * version `basedOn` (its `updatedAt`) the translation was made from; answers whether it was stored. It counts as a
   * change for sync but leaves the recipe where it is in the list.
   */
  setTranslations: (id: string, basedOn: string, language: string | null, translations: Recipe['translations']) => Promise<boolean>;
  /**
   * Stores a recipe's nutrition, worked out from its ingredients. Only if the recipe is still the version `basedOn`
   * it was worked out for; answers whether it was stored. Like a translation, a change for sync that leaves the recipe
   * where it is in the list.
   */
  setNutrition: (id: string, basedOn: string, nutrition: Recipe['nutrition']) => Promise<boolean>;
  /**
   * Stores recipes' tags after a tag was renamed, merged, deleted or added on them (`src/lib/tags.ts`), with their
   * translations (the card follows the tags): all of them or, when it fails, none, and the listeners hear of it once.
   * A recipe that is no longer the version `basedOn` is left as it is; answers the ids of those stored. Like a
   * translation, a change for sync that leaves the recipe where it is in the list: changing a tag isn't editing it.
   */
  setTags: (changes: TagChange[]) => Promise<string[]>;
  /**
   * The person's own notes or rating, whichever is given. Like a translation, a change for sync that leaves the recipe
   * where it is in the list: saying what one thinks of a recipe doesn't change it.
   */
  setMine: (id: string, mine: Partial<Pick<Recipe, 'notes' | 'rating'>>) => Promise<void>;
  /** The cookbooks a recipe is in (replacing the ones it was in). */
  setCookbooks: (id: string, cookbookIds: string[]) => Promise<void>;
  /** Every cookbook, by name. */
  listCookbooks: () => Promise<Cookbook[]>;
  /** A new cookbook in a collection (null while signed out). Returns its id. */
  createCookbook: (input: CookbookInput, collectionId: string | null) => Promise<string>;
  updateCookbook: (id: string, input: CookbookInput) => Promise<void>;
  /**
   * Deletes a cookbook; its recipes stay, only no longer in it. With `withRecipes`, its recipes that are in no other
   * cookbook are deleted too.
   */
  removeCookbook: (id: string, withRecipes: boolean) => Promise<void>;
  /** Every item on the grocery lists, of every collection (screens show the one of the collection shown). */
  listGroceries: () => Promise<GroceryItem[]>;
  /**
   * Puts items on the list of a collection (null while signed out): at the end, or between two rows (`place`). Returns
   * the items made.
   */
  addGroceries: (items: GroceryInput[], collectionId: string | null, place?: GroceryPlace) => Promise<GroceryItem[]>;
  /**
   * Ticks items off, or puts them back on the list; put back with a `position`, they move there too (the grocery list
   * puts what is unticked from the recently ticked off at its top).
   */
  tickGroceries: (ids: string[], ticked: boolean, position?: string) => Promise<void>;
  /** Takes items off the list for good. */
  removeGroceries: (ids: string[]) => Promise<void>;
  /**
   * Puts removed items back as they were (Undo): with their ids, names, amounts, ticks and positions, so they
   * return to their place in the list. Counts as a change, so sync brings them back on other devices too.
   */
  restoreGroceries: (items: GroceryItem[]) => Promise<void>;
  /**
   * Changes what a row of the list says. Its first item takes the new name, amount and unit (and keeps its place and who
   * added it); the others of the row go, as the new amount replaces their total.
   */
  editGroceries: (ids: string[], change: Pick<GroceryItem, 'name' | 'amount' | 'unit'>) => Promise<void>;
  /** Stores a photo and returns the `imagePath` to save on a recipe. A replaced photo is deleted by `update`. */
  savePhoto: (photo: PhotoFile) => Promise<string>;
  /** Where to load a stored photo from, or null if it is gone. */
  photoUrl: (imagePath: string) => Promise<string | null>;
  /**
   * Called after any change, including changes made in other browser tabs; with `only`, after a change to that part
   * (a screen that shows recipes doesn't load them all again when a grocery is ticked). Returns an unsubscribe function.
   */
  subscribe: (listener: () => void, only?: RepositoryChange) => () => void;
  /** What sync needs. Screens never use it. */
  sync: SyncStore;
};

/** A recipe as sync sees it: deleted ones are kept as a mark (`deletedAt`) until the account has it too. */
export type SyncRecipe = Recipe & { deletedAt: string | null };

/** A cookbook as sync sees it, with its delete mark like a recipe's. */
export type SyncCookbook = Cookbook & { deletedAt: string | null };

/** A grocery item as sync sees it, with its delete mark like a recipe's. */
export type SyncGroceryItem = GroceryItem & { deletedAt: string | null };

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
   * After a download: tells the listeners of whatever `applyRemote`, `applyRemoteCookbook` and `applyRemoteGrocery` took
   * and they haven't heard of yet (while it runs they hear of it a few times a second, not once per recipe).
   */
  applied: () => void;
  /**
   * Before an upload, with the collections the account may add to: a changed recipe in no collection yet goes into the
   * default one; a changed recipe in a collection the account doesn't have (signed in to another account) or may only
   * view becomes a new recipe there, under a new id. Delete marks of such recipes go. Cookbooks are taken along the
   * same way (one under a new id keeps its recipes). Returns how many were moved so.
   */
  adopt: (defaultId: string, known: string[]) => Promise<number>;
  /**
   * After a download: unchanged recipes, cookbooks and grocery items of collections the account is no longer in (deleted, or left) go
   * from this device, the recipes with their photos (unless another recipe uses the same photo).
   */
  dropOutside: (known: string[]) => Promise<void>;
  /**
   * After signing out: every recipe, cookbook and grocery item counts as changed and as not on any account, and delete marks go. Recipes keep
   * their collection, so signing in to the same account again finds them in place.
   */
  forgetAccount: () => Promise<void>;
  /** Cookbooks changed since they were last uploaded, delete marks included. */
  changedCookbooks: () => Promise<SyncCookbook[]>;
  markCookbookUploaded: (id: string, updatedAt: string) => Promise<void>;
  /** Like `applyRemote`, for a cookbook. */
  applyRemoteCookbook: (cookbook: SyncCookbook) => Promise<boolean>;
  /** Grocery items changed since they were last uploaded, delete marks included. */
  changedGroceries: () => Promise<SyncGroceryItem[]>;
  markGroceryUploaded: (id: string, updatedAt: string) => Promise<void>;
  /** Like `applyRemote`, for a grocery item. */
  applyRemoteGrocery: (item: SyncGroceryItem) => Promise<boolean>;
  /**
   * Like `adopt`, for the grocery list: a changed item in no collection yet goes onto the list shown (`listId`), one of
   * a collection the account doesn't have onto it too, under a new id. Returns how many got a new id.
   */
  adoptGroceries: (listId: string, known: string[]) => Promise<number>;
  /** A stored photo's bytes, for the upload. */
  photoBytes: (imagePath: string) => Promise<Uint8Array | null>;
  hasPhoto: (imagePath: string) => Promise<boolean>;
  /** Stores a downloaded photo under the account's `imagePath`. */
  storePhoto: (imagePath: string, bytes: Uint8Array) => Promise<void>;
};

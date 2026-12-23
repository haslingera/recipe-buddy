export type Ingredient = {
  /**
   * Stable within the recipe, so steps can point at the ingredient even when the list is reordered. Recipes saved
   * before this existed have none; the form assigns one the next time such a recipe is edited.
   */
  id: string;
  amount: number | null;
  /** The upper end of a range ("1-2 tsp": amount 1, amountMax 2); missing for a single amount. */
  amountMax?: number;
  /** A key from `src/lib/units.ts` for a known unit (shown in the active language; in the form, in the recipe's), otherwise the text as typed. */
  unit: string;
  name: string;
  group?: string;
};

/** An ingredient a step uses, so cooking mode can show what to take for it. */
export type StepIngredient = {
  ingredientId: string;
  /** How much of it this step uses, in the ingredient's unit and for the recipe's servings. Missing means all of it. */
  amount?: number | null;
};

export type Step = {
  text: string;
  /** Missing on recipes saved before this existed, and on steps without a link. */
  ingredients?: StepIngredient[];
};

/**
 * A recipe's search card in another language: what the overview shows and searches (title, tags, ingredient names,
 * group titles and units typed as text). Made with the import, or later when a list needs it. `stamp` is that of the
 * recipe's own title, tags and ingredients it was made from (`cardStamp` in `src/lib/translation.ts`), so a card of
 * an older version is simply not used.
 */
export type TranslatedCard = {
  stamp: string;
  title: string;
  tags: string[];
  /** By ingredient id. `unit` only for a unit typed as text (a known unit's key is shown in the active language anyway). */
  ingredients: Record<string, { name: string; unit?: string; group?: string }>;
};

/** The rest of a recipe in another language, made the first time it is opened in that language. */
export type TranslatedBody = {
  stamp: string;
  description: string | null;
  /** One per step, in order. */
  steps: string[];
};

/**
 * Texts whose translation is already settled, kept after the recipe was edited in another language: the text as
 * written → its translation (for the unchanged parts, the words the recipe had before). Only what the edit changed is
 * then translated, and the rest keeps its wording. `stamp` is of the recipe it was made for (`knownStamp`).
 */
export type KnownTexts = { stamp: string; texts: Record<string, string> };

export type RecipeTranslation = { card?: TranslatedCard; body?: TranslatedBody; known?: KnownTexts };

/** By app language ("de", "en"). Only ever written through the repository's `setTranslations`. */
export type RecipeTranslations = { de?: RecipeTranslation; en?: RecipeTranslation };

/** Calories and grams of protein, carbohydrate and fat. */
export type NutritionValues = { kcal: number; protein: number; carbs: number; fat: number };

/**
 * One ingredient line's nutrition, for the line as written (the recipe's own servings). `stamp` is that of the line
 * (`lineStamp` in `src/lib/nutrition/nutrition.ts`), so after an edit to the line it is asked again.
 */
export type IngredientNutrition = {
  stamp: string;
  /** Null for a line that can't be weighed (oil for frying), which is left out and named. */
  values: NutritionValues | null;
  /** How the sentence names it, in each app language, as it reads after "from" ("the eggs", "den Eiern"). */
  name?: { de?: string; en?: string };
};

/** What an ingredient can contain that a diet or an allergy is about. `animal`: honey and the like. */
export type FoodContent = 'meat' | 'fish' | 'dairy' | 'eggs' | 'animal' | 'gluten' | 'nuts' | 'soy';

/**
 * What one ingredient contains and what could stand in for it, the same for everyone: whom it is a hint for is decided
 * on each person's device (`src/lib/diet/diet.ts`). `stamp` is that of its name (`dietStamp`).
 */
export type IngredientDiet = {
  stamp: string;
  contains: FoodContent[];
  /** What depends on the product (stock, wine). */
  maybe?: FoodContent[];
  /** The closest first, each with what it contains itself. */
  instead?: { de: string; en: string; contains: FoodContent[] }[];
  /** The dish works without it. */
  fine?: boolean;
};

/** What is known about a recipe's nutrition. See `src/lib/nutrition/nutrition.ts`. */
export type RecipeNutrition = {
  /** The figures per serving the recipe's own web page gave, while its ingredients and servings are as they were imported. */
  page?: { stamp: string; perServing: NutritionValues };
  /** By ingredient id. */
  ingredients: Record<string, IngredientNutrition>;
  /** What each ingredient contains, by its id, once someone who may change the recipe has food preferences. */
  diet?: Record<string, IngredientDiet>;
};

export type Recipe = {
  id: string;
  title: string;
  description: string | null;
  servings: number | null;
  /** Minutes */
  prepTime: number | null;
  /** Minutes */
  cookTime: number | null;
  ingredients: Ingredient[];
  steps: Step[];
  imagePath: string | null;
  sourceNote: string | null;
  sourceUrl: string | null;
  tags: string[];
  /** The person's own notes on the recipe (what they thought of it, what they changed). Plain text with line breaks. */
  notes: string | null;
  /** The person's own rating, 1 to 5 whole stars, or null when not rated. */
  rating: number | null;
  /**
   * The collection the recipe is in (phase 7), or null while it is on no account (signed out, or not synced yet).
   * Changed only through the repository's `move`.
   */
  collectionId: string | null;
  /**
   * Who added it to its collection: the account's user id as sync brings it, or null for one added on this device (or
   * by an account that is gone). Shown in a shared collection ("Added by Lena"). Not changed by the app.
   */
  addedBy: string | null;
  /**
   * The cookbooks the recipe is in, by id (cookbooks of its own collection; a recipe can be in any number of them).
   * Changed only through the repository's `setCookbooks`; an id whose cookbook is gone is simply ignored.
   */
  cookbookIds: string[];
  /**
   * The language the recipe is written in ("de", "en", or another code), or null while it isn't known (written by
   * hand, or from before this existed; the first translation finds it out).
   */
  language: string | null;
  /** The recipe in the app's other languages, made when needed. See `src/lib/translation.ts`. */
  translations: RecipeTranslations;
  /** Its nutrition, worked out from the ingredients the first time it is opened, or null before then. */
  nutrition: RecipeNutrition | null;
  createdAt: string;
  updatedAt: string;
};

/** What the form edits. The collection is chosen when the recipe is created and changed by moving it. */
export type RecipeInput = Omit<Recipe, 'id' | 'collectionId' | 'addedBy' | 'cookbookIds' | 'createdAt' | 'updatedAt'>;

/**
 * A cookbook: a list of recipes the person puts together, with a name and a line about it. It only sorts: who sees it
 * follows from its collection, like its recipes. A recipe can be in several.
 */
export type Cookbook = {
  id: string;
  name: string;
  description: string | null;
  /** Its collection, or null while it is on no account (signed out, or not synced yet). */
  collectionId: string | null;
  createdAt: string;
  updatedAt: string;
};

/** What the cookbook sheet edits. */
export type CookbookInput = Pick<Cookbook, 'name' | 'description'>;

/**
 * One thing put on the grocery list: from a recipe (its ingredient, for the servings shown then) or typed in. The list
 * shows those of the same name and unit as one row, their amounts added up (`src/lib/groceries.ts`), so each addition
 * stays its own item and two people adding at once never overwrite each other.
 */
export type GroceryItem = {
  id: string;
  name: string;
  amount: number | null;
  /** Like an ingredient's: a key from `src/lib/units.ts`, or the text as typed. */
  unit: string;
  /** The recipe it came from (its title as it was then), or null for one typed in. */
  recipeId: string | null;
  recipeTitle: string | null;
  /** Who added it: the account's user id as sync brings it, or null for one added on this device. */
  addedBy: string | null;
  /** When it was ticked off, or null while it is still to buy. */
  tickedAt: string | null;
  /** The collection whose list it is on, or null while it is on no account (signed out, or not synced yet). */
  collectionId: string | null;
  /**
   * Where it is in the list, compared as plain text: when it was added (`createdAt`) for one added at the end, or a
   * string between its neighbours' for one written between two rows (`positionBetween`). Synced, so everyone sees the
   * list in the same order.
   */
  position: string;
  createdAt: string;
  updatedAt: string;
};

/** Where items being added go: between two rows (`after` the position of the one above, `before` the one below's). */
export type GroceryPlace = { after: string; before: string | null };

/** What adding to the list takes. */
export type GroceryInput = Pick<GroceryItem, 'name' | 'amount' | 'unit' | 'recipeId' | 'recipeTitle'>;

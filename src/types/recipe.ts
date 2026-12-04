export type Ingredient = {
  /**
   * Stable within the recipe, so steps can point at the ingredient even when the list is reordered. Recipes saved
   * before this existed have none; the form assigns one the next time such a recipe is edited.
   */
  id: string;
  amount: number | null;
  /** A key from `src/lib/units.ts` for a known unit (shown in the active language), otherwise the text as typed. */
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
  createdAt: string;
  updatedAt: string;
};

/** What the form edits. The collection is chosen when the recipe is created and changed by moving it. */
export type RecipeInput = Omit<Recipe, 'id' | 'collectionId' | 'addedBy' | 'createdAt' | 'updatedAt'>;

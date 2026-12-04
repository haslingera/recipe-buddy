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
  createdAt: string;
  updatedAt: string;
};

export type RecipeInput = Omit<Recipe, 'id' | 'createdAt' | 'updatedAt'>;

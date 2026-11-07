export type Ingredient = {
  amount: number | null;
  unit: string;
  name: string;
  group?: string;
};

export type Step = {
  text: string;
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
  createdAt: string;
  updatedAt: string;
};

export type RecipeInput = Omit<Recipe, 'id' | 'createdAt' | 'updatedAt'>;

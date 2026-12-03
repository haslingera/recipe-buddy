// The ingredients as plain text, one per line ("2 tbsp olive oil"), for sharing them with another app, such as a
// shopping list. Amounts are for the servings shown, as on the recipe page.
import type { Language } from '@/i18n';
import type { Ingredient } from '@/types/recipe';

import { formatScaledQuantity } from './ingredient';

export function ingredientListText(ingredients: Pick<Ingredient, 'amount' | 'unit' | 'name'>[], language: Language, factor = 1): string {
  return ingredients
    .map((ingredient) => [formatScaledQuantity(ingredient, language, factor), ingredient.name.trim()].filter(Boolean).join(' '))
    .filter(Boolean)
    .join('\n');
}

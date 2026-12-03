// The ingredients as plain text, one per line ("2 tbsp olive oil"), for sharing them with another app, such as a
// shopping list. Amounts are for the servings and in the units shown, as on the recipe page.
import type { Language } from '@/i18n';
import type { Ingredient } from '@/types/recipe';

import { formatShownQuantity } from './ingredient';
import type { UnitSystem } from './unitConversion';

export function ingredientListText(
  ingredients: Pick<Ingredient, 'amount' | 'unit' | 'name'>[],
  language: Language,
  factor = 1,
  system: UnitSystem = 'written',
): string {
  return ingredients
    .map((ingredient) => [formatShownQuantity(ingredient, language, factor, system).text, ingredient.name.trim()].filter(Boolean).join(' '))
    .filter(Boolean)
    .join('\n');
}

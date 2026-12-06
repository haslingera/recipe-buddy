// The ingredients as plain text, one per line ("2 tbsp olive oil"), for sharing them with another app, such as a
// shopping list. Amounts are for the servings and in the units shown, as on the recipe page. An ingredient listed twice
// (sugar for the dough and for the glaze) is one line with both amounts added up, as it is bought once.
import type { Language } from '@/i18n';
import type { Ingredient } from '@/types/recipe';

import { combined } from './combinedIngredients';
import { formatShownName, formatShownQuantity } from './ingredient';
import type { UnitSystem } from './unitConversion';

export function ingredientListText(
  ingredients: Pick<Ingredient, 'amount' | 'amountMax' | 'unit' | 'name'>[],
  language: Language,
  factor = 1,
  system: UnitSystem = 'written',
): string {
  return combined(ingredients)
    .map((ingredient) => [formatShownQuantity(ingredient, language, factor, system).text, formatShownName(ingredient.name.trim(), language, system)].filter(Boolean).join(' '))
    .filter(Boolean)
    .join('\n');
}

// The sentence under a recipe's ingredients that says what is in it: "Per serving about 310 kcal, with 16 g protein,
// 17 g carbs and 20 g fat. Most of it comes from the eggs and the feta. Estimated from the ingredients." Pure, so it is
// tested with `npm test`.
import type { Language } from '@/i18n';
import type { NutritionValues, Recipe } from '@/types/recipe';

import { shortIngredientName } from '../ingredientName';
import { shortSource, sourceLink } from '../source';
import { roundedValues, type ShownNutrition } from './nutrition';

type Translate = (key: string, options?: Record<string, unknown>) => string;
/** A number as the app writes it in its language (`formatAmount`). */
type FormatNumber = (value: number) => string;

/** Left-out lines named one by one up to this many; more are counted. */
const namedLeftOut = 2;

/**
 * The sentence for a recipe's nutrition, in the app's language, and for a website's own figures where they are from
 * ("From example.com", a line of its own). `recipe` is the recipe as shown (translated where it
 * is), so left-out lines are named as the list names them. `format` writes a number (`formatAmount` in the app; a
 * parameter so the sentence stays free of the app's language setting and can be tested).
 */
export function nutritionSentence(
  shown: ShownNutrition,
  recipe: Pick<Recipe, 'ingredients' | 'nutrition' | 'sourceNote' | 'sourceUrl'>,
  language: Language,
  t: Translate,
  format: FormatNumber,
): { sentence: string; from: string | null } {
  if (shown.source === 'page') {
    const site = sourceLink(recipe.sourceNote, recipe.sourceUrl);
    return {
      sentence: t('nutrition.pagePerServing', formatted(shown.perServing, format)),
      from: site ? t('nutrition.fromPage', { site: shortSource(site) }) : t('nutrition.fromPageUnnamed'),
    };
  }

  const parts = [shown.perServing ? t('nutrition.perServing', formatted(shown.perServing, format)) : t('nutrition.whole', formatted(shown.total, format))];

  // "Most of it comes from …" only when each of them has its name in this language
  const names = shown.mostlyFrom.map((id) => recipe.nutrition?.ingredients[id]?.name?.[language]);
  if (names.length && names.every(Boolean)) {
    parts.push(names.length === 1 ? t('nutrition.mostlyOne', { first: names[0] }) : t('nutrition.mostlyTwo', { first: names[0], second: names[1] }));
  }

  if (!shown.leftOut.length) parts.push(t('nutrition.estimated'));
  else if (shown.leftOut.length > namedLeftOut) parts.push(t('nutrition.estimatedWithoutMany', { count: shown.leftOut.length }));
  else {
    // As the list names them, without the notes after a comma ("vanilla pod", not "vanilla pod, split")
    const leftOut = shown.leftOut.map((id) => shortIngredientName(recipe.ingredients.find((ingredient) => ingredient.id === id)?.name ?? ''));
    parts.push(t('nutrition.estimatedWithout', { names: leftOut.join(` ${t('nutrition.and')} `) }));
  }
  return { sentence: parts.join(' '), from: null };
}

function formatted(values: NutritionValues, format: FormatNumber): Record<string, string> {
  const rounded = roundedValues(values);
  return { kcal: format(rounded.kcal), protein: format(rounded.protein), carbs: format(rounded.carbs), fat: format(rounded.fat) };
}

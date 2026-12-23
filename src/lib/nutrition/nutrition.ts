// A recipe's nutrition, worked out from its ingredients: the model says what each line weighs and which common food it
// is, the server looks the food up (`foods.ts`) and answers the values for the line as written, and the app adds them
// up here. Each line's values carry a stamp of the line, so after an edit only the lines that changed are asked again.
// A page's own figures (schema.org) are kept as they are while the ingredients are as they were. Pure, so it is tested
// with `npm test`.
import { stampOf } from '../translation';

import type { Ingredient, IngredientNutrition, NutritionValues, Recipe, RecipeNutrition } from '@/types/recipe';

const none: NutritionValues = { kcal: 0, protein: 0, carbs: 0, fat: 0 };

/** What a line's values are made from: its amount, unit and name. */
export function lineStamp(ingredient: Pick<Ingredient, 'amount' | 'amountMax' | 'unit' | 'name'>): string {
  return stampOf([ingredient.amount, ingredient.amountMax ?? null, ingredient.unit, ingredient.name]);
}

/** What a page's figures are for: every line and the servings, as they were imported. */
export function pageStamp(recipe: Pick<Recipe, 'ingredients' | 'servings'>): string {
  return stampOf([recipe.servings, recipe.ingredients.map(lineStamp)]);
}

/** Whether a recipe is worth working out: it has an ingredient with an amount. */
export function canEstimate(recipe: Pick<Recipe, 'ingredients'>): boolean {
  return recipe.ingredients.some((ingredient) => ingredient.amount !== null);
}

/** The ingredients whose values are missing or were made for another version of their line. */
export function linesToAsk(recipe: Pick<Recipe, 'ingredients' | 'nutrition'>): Ingredient[] {
  const known = recipe.nutrition?.ingredients ?? {};
  return recipe.ingredients.filter((ingredient) => known[ingredient.id]?.stamp !== lineStamp(ingredient));
}

/** The recipe's nutrition with the answers for some of its lines put in, and the lines that are gone left out. */
export function withLines(recipe: Pick<Recipe, 'ingredients' | 'nutrition'>, answers: Record<string, IngredientNutrition>): RecipeNutrition {
  const known = recipe.nutrition?.ingredients ?? {};
  const ingredients: Record<string, IngredientNutrition> = {};
  for (const ingredient of recipe.ingredients) {
    const entry = answers[ingredient.id] ?? known[ingredient.id];
    if (entry && entry.stamp === lineStamp(ingredient)) ingredients[ingredient.id] = entry;
  }
  return { ...(recipe.nutrition?.page ? { page: recipe.nutrition.page } : {}), ingredients, ...(recipe.nutrition?.diet ? { diet: recipe.nutrition.diet } : {}) };
}

function add(a: NutritionValues, b: NutritionValues): NutritionValues {
  return { kcal: a.kcal + b.kcal, protein: a.protein + b.protein, carbs: a.carbs + b.carbs, fat: a.fat + b.fat };
}

function times(values: NutritionValues, factor: number): NutritionValues {
  return { kcal: values.kcal * factor, protein: values.protein * factor, carbs: values.carbs * factor, fat: values.fat * factor };
}

/** What the recipe shows about its nutrition, or null when there is nothing (yet) to show. */
export type ShownNutrition =
  | {
      source: 'page';
      /** Per serving, as the page gave it. */
      perServing: NutritionValues;
    }
  | {
      source: 'estimate';
      /** Per serving, or for the whole recipe when it says for how many servings it is. */
      perServing: NutritionValues | null;
      total: NutritionValues;
      /** Each line's values for the recipe as written; null for a line that couldn't be weighed. */
      byIngredient: Record<string, NutritionValues | null>;
      /** The ingredients that give most of the calories (one or two, biggest first), by id. */
      mostlyFrom: string[];
      /** The lines with an amount left out because they couldn't be weighed, by id (not those "to taste"). */
      leftOut: string[];
    };

/**
 * The recipe's nutrition as far as it is known: a page's figures while the ingredients are as they were imported, an
 * estimate once every line has its values, otherwise null (still to be worked out, or nothing to work out).
 */
export function shownNutrition(recipe: Pick<Recipe, 'ingredients' | 'servings' | 'nutrition'>): ShownNutrition | null {
  const nutrition = recipe.nutrition;
  if (!nutrition) return null;
  if (nutrition.page && nutrition.page.stamp === pageStamp(recipe)) return { source: 'page', perServing: nutrition.page.perServing };
  if (!canEstimate(recipe) || linesToAsk(recipe).length) return null;

  const byIngredient: Record<string, NutritionValues | null> = {};
  let total = none;
  const leftOut: string[] = [];
  for (const ingredient of recipe.ingredients) {
    const values = nutrition.ingredients[ingredient.id].values;
    byIngredient[ingredient.id] = values;
    if (values) total = add(total, values);
    // A line without an amount ("salt, to taste") isn't missed; one with an amount the model couldn't weigh is named
    else if (ingredient.amount !== null) leftOut.push(ingredient.id);
  }
  if (total.kcal <= 0) return null;
  const servings = recipe.servings && recipe.servings > 0 ? recipe.servings : null;
  return {
    source: 'estimate',
    perServing: servings ? times(total, 1 / servings) : null,
    total,
    byIngredient,
    mostlyFrom: mostlyFrom(recipe.ingredients, byIngredient, total.kcal),
    leftOut,
  };
}

/**
 * The one or two ingredients that give more than half the calories between them, biggest first; none when the
 * calories are spread out. An ingredient listed twice counts once, with both lines added up.
 */
export function mostlyFrom(ingredients: Ingredient[], byIngredient: Record<string, NutritionValues | null>, totalKcal: number): string[] {
  const byName = new Map<string, { id: string; kcal: number }>();
  for (const ingredient of ingredients) {
    const kcal = byIngredient[ingredient.id]?.kcal ?? 0;
    const key = ingredient.name.trim().toLocaleLowerCase();
    const entry = byName.get(key);
    if (entry) entry.kcal += kcal;
    else byName.set(key, { id: ingredient.id, kcal });
  }
  const sorted = [...byName.values()].sort((a, b) => b.kcal - a.kcal);
  if (!sorted.length || totalKcal <= 0) return [];
  if (sorted[0].kcal > totalKcal / 2) return [sorted[0].id];
  if (sorted.length > 1 && sorted[0].kcal + sorted[1].kcal > totalKcal / 2) return [sorted[0].id, sorted[1].id];
  return [];
}

/** Rounded for reading: calories to whole numbers (tens from 1000), grams to whole grams. */
export function roundedValues(values: NutritionValues): NutritionValues {
  const kcal = values.kcal >= 1000 ? Math.round(values.kcal / 10) * 10 : Math.round(values.kcal);
  return { kcal, protein: Math.round(values.protein), carbs: Math.round(values.carbs), fat: Math.round(values.fat) };
}

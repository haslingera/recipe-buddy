// A recipe's nutrition on its page: worked out the first time the recipe is opened, and again for the lines that
// changed after an edit. What comes back is stored on the recipe (`repository.setNutrition`), so it is asked once and
// syncs to everyone's devices. Without a connection the page simply shows none.
import { useEffect, useSyncExternalStore } from 'react';

import { useRecipeRepository } from '@/db';
import type { RecipeRepository } from '@/db/repository';
import type { Ingredient, IngredientDiet, IngredientNutrition, Recipe, RecipeNutrition } from '@/types/recipe';

import { sessionHeaders } from './account';
import { dietStamp, dietToAsk, wantsHints, withDiet } from './diet/diet';
import { useFoodPreferences } from './foodPreferences';
import { formatIngredientLine } from './ingredient';
import { canEstimate, lineStamp, linesToAsk, pageStamp, withLines } from './nutrition/nutrition';
import type { DietAnswer, DietLine } from './recipeImport/diet';
import type { NutritionLine, NutritionLineAnswer } from './recipeImport/nutrition';

/** After a failure without a connection, the same lines are asked again after this long. */
const offlineRetry = 60_000;

// What was asked already, by recipe and the stamps of the lines asked. A failure other than a missing connection isn't
// asked again until the app starts anew, so a recipe the model can't do never loops.
const asked = new Map<string, number>();
const busy = new Set<string>();
const watchers = new Set<() => void>();
let progress = 0;

function changed() {
  progress++;
  watchers.forEach((watcher) => watcher());
}

function useProgress(): number {
  return useSyncExternalStore(
    (watcher) => {
      watchers.add(watcher);
      return () => watchers.delete(watcher);
    },
    () => progress,
    () => 0,
  );
}

function due(key: string): boolean {
  const at = asked.get(key);
  return at === undefined || (at !== Infinity && Date.now() - at > offlineRetry);
}

/** The weight a line gives exactly, in grams (g and kg; a range counts its middle). */
function exactGrams(ingredient: Ingredient): number | undefined {
  if (ingredient.amount === null) return undefined;
  const amount = ingredient.amountMax ? (ingredient.amount + ingredient.amountMax) / 2 : ingredient.amount;
  if (ingredient.unit === 'g') return amount;
  if (ingredient.unit === 'kg') return amount * 1000;
  return undefined;
}

/** Whether a recipe's nutrition still has to be worked out: it has amounts, and neither a page's figures nor all lines. */
function needsWork(recipe: Recipe): boolean {
  if (!canEstimate(recipe)) return false;
  if (recipe.nutrition?.page && recipe.nutrition.page.stamp === pageStamp(recipe)) return false;
  return linesToAsk(recipe).length > 0;
}

// What the ingredients of a recipe the person may only view contain: it can't be stored on the recipe, so it is known
// while the app runs. By recipe id.
const viewed = new Map<string, Record<string, IngredientDiet>>();

async function workOut(repository: RecipeRepository, recipe: Recipe, key: string, lines: Ingredient[], diet: Ingredient[], editable: boolean, keep?: Keep) {
  const language = recipe.language === 'de' ? 'de' : 'en';
  const request: NutritionLine[] = lines.map((ingredient) => {
    const grams = exactGrams(ingredient);
    return { id: ingredient.id, line: formatIngredientLine(ingredient, language), ...(grams !== undefined ? { grams } : {}) };
  });
  asked.set(key, Date.now());
  busy.add(recipe.id);
  changed();
  const dietRequest: DietLine[] = diet.map(({ id, name }) => ({ id, name }));
  let answers: { ingredients?: NutritionLineAnswer[]; diet?: DietAnswer[] } | 'offline' | 'failed' = 'failed';
  try {
    const response = await fetch('/nutrition', {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...(await sessionHeaders()) },
      body: JSON.stringify({ title: recipe.title, lines: request, ...(dietRequest.length ? { diet: dietRequest } : {}) }),
    });
    try {
      const body = (await response.json()) as { ingredients?: NutritionLineAnswer[]; diet?: DietAnswer[]; error?: string; reason?: string };
      if (Array.isArray(body.ingredients) || Array.isArray(body.diet)) answers = body;
      else if (body.reason) console.warn(`Working out nutrition failed: ${body.error} (${body.reason})`);
    } catch {
      // Not our answer
    }
  } catch {
    answers = 'offline';
  }
  busy.delete(recipe.id);
  changed();
  if (answers === 'offline') {
    // Asked again once it is due, if the page is still open
    setTimeout(changed, offlineRetry + 1000);
    return;
  }
  asked.set(key, Infinity);
  if (answers === 'failed') return;
  // A line the answer left out counts as one that can't be weighed, so the rest still shows
  let next: RecipeNutrition | null = recipe.nutrition;
  if (lines.length && Array.isArray(answers.ingredients)) {
    const found: Record<string, IngredientNutrition> = {};
    for (const ingredient of lines) {
      const answer = answers.ingredients.find((item) => item.id === ingredient.id);
      found[ingredient.id] = { stamp: lineStamp(ingredient), values: answer?.values ?? null, ...(answer?.name ? { name: answer.name } : {}) };
    }
    next = withLines(recipe, found);
  }
  if (diet.length && Array.isArray(answers.diet)) {
    // One the answer left out stays unknown: silence would read as "fits"
    const found: Record<string, IngredientDiet> = {};
    for (const ingredient of diet) {
      const answer = answers.diet.find((item) => item.id === ingredient.id);
      if (answer) found[ingredient.id] = { ...answer, stamp: dietStamp(ingredient) };
    }
    if (!editable) {
      viewed.set(recipe.id, { ...viewed.get(recipe.id), ...found });
      changed();
      return;
    }
    if (Object.keys(found).length) next = withDiet({ ...recipe, nutrition: next }, found);
  }
  if (!editable || next === recipe.nutrition) return;
  // Not stored when the recipe changed meanwhile (a note saved): asked again for the recipe as it is now
  const stored = await (keep ? keep(next) : repository.setNutrition(recipe.id, recipe.updatedAt, next));
  // Stored, what is left to ask is another key; this one is asked again should the answer get lost (an edit form that
  // was open meanwhile saves the recipe as it knew it)
  asked.delete(key);
  if (!stored) changed();
}

/** Where the answers go for a recipe that isn't in the repository (an idea of Just cook): whether they were kept. */
type Keep = (nutrition: RecipeNutrition | null) => Promise<boolean>;

const nothingToAsk: Ingredient[] = [];

/**
 * Works out the nutrition of a recipe while its page is open (`recipe` as stored, not as translated), and, for someone
 * with food preferences, what its ingredients contain. Only a recipe the person may change (`editable`) keeps the
 * answers; for one they may only view, just the latter is asked. Answers whether the nutrition is being worked out now,
 * for the page to show lines in its place, and what is known of the ingredients for the hints.
 */
export function useNutrition(recipe: Recipe | null | undefined, editable: boolean, keep?: Keep): { working: boolean; diet: Record<string, IngredientDiet> | undefined } {
  const repository = useRecipeRepository();
  const step = useProgress();
  const hints = wantsHints(useFoodPreferences());
  const here = recipe ? viewed.get(recipe.id) : undefined;
  // What was asked here only where it is about the ingredient as it is now: its owner's app may know better since
  const current = here && recipe ? recipe.ingredients.filter((each) => here[each.id]?.stamp === dietStamp(each)).map((each) => [each.id, here[each.id]] as const) : [];
  const known = current.length ? { ...recipe?.nutrition?.diet, ...Object.fromEntries(current) } : recipe?.nutrition?.diet;
  const lines = recipe && editable && needsWork(recipe) ? linesToAsk(recipe) : nothingToAsk;
  const diet = recipe && hints ? dietToAsk(recipe.ingredients, known) : nothingToAsk;
  const key = recipe && (lines.length || diet.length) ? `${recipe.id}:${lines.map(lineStamp).join(',')}:${diet.map(dietStamp).join(',')}` : '';

  useEffect(() => {
    if (!recipe || !key || !due(key)) return;
    workOut(repository, recipe, key, lines, diet, editable, keep);
    // When the lines to ask change or an answer couldn't be stored, not on every save of notes or ticks
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, repository, step]);

  return { working: !!recipe && lines.length > 0 && busy.has(recipe.id), diet: known };
}

// A recipe's nutrition on its page: worked out the first time the recipe is opened, and again for the lines that
// changed after an edit. What comes back is stored on the recipe (`repository.setNutrition`), so it is asked once and
// syncs to everyone's devices. Without a connection the page simply shows none.
import { useEffect, useSyncExternalStore } from 'react';

import { useRecipeRepository } from '@/db';
import type { RecipeRepository } from '@/db/repository';
import type { Ingredient, IngredientNutrition, Recipe } from '@/types/recipe';

import { sessionHeaders } from './account';
import { formatIngredientLine } from './ingredient';
import { canEstimate, lineStamp, linesToAsk, pageStamp, withLines } from './nutrition/nutrition';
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

async function workOut(repository: RecipeRepository, recipe: Recipe, key: string) {
  const lines = linesToAsk(recipe);
  const language = recipe.language === 'de' ? 'de' : 'en';
  const request: NutritionLine[] = lines.map((ingredient) => {
    const grams = exactGrams(ingredient);
    return { id: ingredient.id, line: formatIngredientLine(ingredient, language), ...(grams !== undefined ? { grams } : {}) };
  });
  asked.set(key, Date.now());
  busy.add(recipe.id);
  changed();
  let answers: NutritionLineAnswer[] | 'offline' | 'failed' = 'failed';
  try {
    const response = await fetch('/nutrition', {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...(await sessionHeaders()) },
      body: JSON.stringify({ title: recipe.title, lines: request }),
    });
    try {
      const body = (await response.json()) as { ingredients?: NutritionLineAnswer[]; error?: string; reason?: string };
      if (Array.isArray(body.ingredients)) answers = body.ingredients;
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
  const found: Record<string, IngredientNutrition> = {};
  for (const ingredient of lines) {
    const answer = answers.find((item) => item.id === ingredient.id);
    found[ingredient.id] = { stamp: lineStamp(ingredient), values: answer?.values ?? null, ...(answer?.name ? { name: answer.name } : {}) };
  }
  // Not stored when the recipe changed meanwhile (a note saved): asked again for the recipe as it is now
  if (!(await repository.setNutrition(recipe.id, recipe.updatedAt, withLines(recipe, found)))) {
    asked.delete(key);
    changed();
  }
}

/**
 * Works out the nutrition of a recipe of the person's own while its page is open (`recipe` as stored, not as
 * translated). Answers whether it is being worked out now, for the page to show lines in its place.
 */
export function useNutrition(recipe: Recipe | null | undefined): boolean {
  const repository = useRecipeRepository();
  const step = useProgress();
  const wanted = !!recipe && needsWork(recipe);
  const key = recipe && wanted ? `${recipe.id}:${linesToAsk(recipe).map(lineStamp).join(',')}` : '';

  useEffect(() => {
    if (!recipe || !key || !due(key)) return;
    workOut(repository, recipe, key);
    // When the lines to ask change or an answer couldn't be stored, not on every save of notes or ticks
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, repository, step]);

  return !!recipe && wanted && busy.has(recipe.id);
}

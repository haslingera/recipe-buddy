// Showing recipes in the app's language: lists ask for the search cards they lack, a recipe page for the rest of its
// recipe. What comes back is stored on the recipe (`repository.setTranslations`), so it is asked once and syncs to
// everyone's devices. Without a connection a recipe simply shows as written.
import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';

import { useRecipeRepository } from '@/db';
import type { RecipeRepository } from '@/db/repository';
import { useLanguage } from '@/i18n';
import type { Recipe } from '@/types/recipe';

import { sessionHeaders } from './account';
import { applyAnswer, cardStamp, bodyStamp, missing, shownIn, translationRequest, type AppLanguage, type TranslationAnswer, type TranslationRequest } from './translation';

/** Recipes per request for search cards. */
const batchSize = 10;
/** After a failure without a connection, the same part is asked again after this long. */
const offlineRetry = 60_000;
/** After a failure with a connection (a busy model, the day's limit), the same part is asked again after this long. */
const failedRetry = 10 * 60_000;

// What was asked already: by language, recipe, part and the stamp of what it was made from, with when it may be
// asked again. A part that was answered isn't asked again until the app starts anew; a failure is asked again after a
// while (a minute without a connection, ten with one), so a recipe the model can't do never loops.
const asked = new Map<string, number>();

function askedKey(language: AppLanguage, recipe: Recipe, part: 'card' | 'body'): string {
  return `${language}:${recipe.id}:${part}:${part === 'card' ? cardStamp(recipe) : bodyStamp(recipe)}`;
}

function due(key: string): boolean {
  const again = asked.get(key);
  return again === undefined || Date.now() > again;
}

// The recipes being translated now, and those whose last try found no connection, for the recipe page to say so
const busy = new Set<string>();
const offline = new Set<string>();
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

type Outcome = TranslationAnswer[] | 'offline' | 'failed';

async function requestTranslations(target: AppLanguage, recipes: TranslationRequest[]): Promise<Outcome> {
  let response: Response;
  try {
    response = await fetch('/translate', {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...(await sessionHeaders()) },
      body: JSON.stringify({ target, recipes }),
    });
  } catch {
    return 'offline';
  }
  try {
    const body = (await response.json()) as { recipes?: TranslationAnswer[]; error?: string; reason?: string };
    if (Array.isArray(body.recipes)) return body.recipes;
    if (body.reason) console.warn(`Translating failed: ${body.error} (${body.reason})`);
  } catch {
    // Not our answer
  }
  return 'failed';
}

/** Asks for the parts and stores what comes back. Answers how it went. */
async function translate(repository: RecipeRepository, language: AppLanguage, recipes: Recipe[], parts: (recipe: Recipe) => { card: boolean; body: boolean }) {
  const keys = recipes.flatMap((recipe) => {
    const wanted = parts(recipe);
    return [...(wanted.card ? [askedKey(language, recipe, 'card')] : []), ...(wanted.body ? [askedKey(language, recipe, 'body')] : [])];
  });
  keys.forEach((key) => asked.set(key, Date.now() + offlineRetry));
  recipes.forEach((recipe) => busy.add(recipe.id));
  changed();
  const outcome = await requestTranslations(
    language,
    recipes.map((recipe) => translationRequest(recipe, parts(recipe), language)),
  );
  recipes.forEach((recipe) => {
    busy.delete(recipe.id);
    if (outcome === 'offline') offline.add(recipe.id);
    else offline.delete(recipe.id);
  });
  changed();
  if (outcome === 'offline') return outcome;
  if (outcome === 'failed') {
    // Asked again after a while (a busy model, the day's limit), not in a loop
    keys.forEach((key) => asked.set(key, Date.now() + failedRetry));
    setTimeout(changed, failedRetry + 1000);
    return outcome;
  }
  // A recipe the answer left out isn't asked again this time
  keys.forEach((key) => asked.set(key, Infinity));
  for (const recipe of recipes) {
    const answer = outcome.find((item) => item.id === recipe.id);
    if (answer && !(await store(repository, recipe, language, answer))) {
      // Its text changed while it was being translated: asked again for the recipe as it is now
      keys.filter((key) => key.startsWith(`${language}:${recipe.id}:`)).forEach((key) => asked.delete(key));
      changed();
    }
  }
  return 'done' as const;
}

/**
 * Stores an answer on the recipe. Something else saved meanwhile (most often its nutrition, asked for at the same
 * moment when it is first opened) only moved its `updatedAt`: then the answer is stored on the recipe as it is now,
 * as long as the texts it was made from are the same. Answers whether it was stored.
 */
async function store(repository: RecipeRepository, recipe: Recipe, language: AppLanguage, answer: TranslationAnswer): Promise<boolean> {
  let current: Recipe | null = recipe;
  for (let attempt = 0; attempt < 3 && current; attempt++) {
    if (cardStamp(current) !== cardStamp(recipe) || bodyStamp(current) !== bodyStamp(recipe)) return false;
    const { language: written, translations } = applyAnswer(current, language, answer);
    if (await repository.setTranslations(current.id, current.updatedAt, written, translations)) return true;
    current = await repository.get(recipe.id);
  }
  // Gone, or changing too fast to keep up with: nothing to ask again for
  return true;
}

/**
 * The recipes as shown in the app's language, for a list and its search. Asks in the background for the search
 * cards that are missing, a few recipes at a time.
 */
export function useShownRecipes(recipes: Recipe[] | null): Recipe[] | null {
  const { language } = useLanguage();
  const repository = useRecipeRepository();
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    if (!recipes) return;
    const waiting = recipes.filter((recipe) => missing(recipe, language).card && due(askedKey(language, recipe, 'card')));
    if (!waiting.length) return;
    let stopped = false;
    // A moment after the list settles, so a burst of changes (a sync) is one round of requests
    const timer = setTimeout(async () => {
      for (let start = 0; start < waiting.length && !stopped; start += batchSize) {
        const outcome = await translate(repository, language, waiting.slice(start, start + batchSize), () => ({ card: true, body: false }));
        if (outcome === 'offline' || outcome === 'failed') {
          setTimeout(() => setRetry((count) => count + 1), (outcome === 'offline' ? offlineRetry : failedRetry) + 1000);
          break;
        }
      }
    }, 800);
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [recipes, language, repository, retry]);

  return useMemo(() => recipes?.map((recipe) => shownIn(recipe, language)) ?? null, [recipes, language]);
}

/** How a recipe is shown: as written, being translated, translated, or as written for want of a connection. */
export type TranslationState = 'own' | 'translating' | 'translated' | 'offline';

/**
 * A recipe as shown in the app's language. Asks for whatever is missing of it (the first time it is opened in that
 * language); until then it shows as written.
 */
export function useShownRecipe(recipe: Recipe | null | undefined): { shown: Recipe | null | undefined; state: TranslationState } {
  const { language } = useLanguage();
  const repository = useRecipeRepository();
  // Also looks again when a part may be asked again (a failure's wait is over, an answer couldn't be stored)
  const step = useProgress();
  const needs = recipe ? missing(recipe, language) : { card: false, body: false };
  const wanted = needs.card || needs.body;

  useEffect(() => {
    if (!recipe || !wanted) return;
    const parts = missing(recipe, language);
    if (!(parts.card && due(askedKey(language, recipe, 'card'))) && !(parts.body && due(askedKey(language, recipe, 'body')))) return;
    translate(repository, language, [recipe], () => parts);
  }, [recipe, wanted, language, repository, step]);

  const shown = useMemo(() => (recipe ? shownIn(recipe, language) : recipe), [recipe, language]);
  // One whose language isn't known yet (written by hand) is most likely in the reader's own, so it shows as it is while
  // that is found out
  const foreign = !!recipe?.language && recipe.language !== language;
  const state: TranslationState = !recipe || !foreign
    ? 'own'
    : !wanted
      ? 'translated'
      : busy.has(recipe.id)
        ? 'translating'
        : offline.has(recipe.id)
          ? 'offline'
          : 'own';
  return { shown, state };
}

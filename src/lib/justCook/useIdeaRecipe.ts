// The recipe of an idea: written when it is opened for the first time, then kept with it for a day (session.ts), saved
// or not.
import { useCallback, useEffect, useSyncExternalStore } from 'react';

import { useFocusEffect } from 'expo-router';

import { useRecipeRepository } from '@/db';
import type { RecipeNutrition } from '@/types/recipe';

import { sessionHeaders } from '../account';
import { recipeFromDraft } from '../linkImport';
import type { ImportedDraft } from '../recipeImport/jsonLd';
import type { FoodPreferences } from '../diet/diet';

import { eatsOf, type KeptIdea } from './chat';
import { changeIdea, ideaIn, ideaKept, ideasOf, useSession } from './session';

export type RecipeProblem = 'offline' | 'limit' | 'busy' | 'failed';

/** `problem` while busy: it is being tried again, and the page that says what went wrong stays until there is an answer. */
type Writing = { busy: boolean; problem: RecipeProblem | null };

// What is being written or didn't work, by idea, outside the page: it goes on when someone leaves, and is never asked twice
let writing: Record<string, Writing> = {};
const listeners = new Set<() => void>();
const setWriting = (id: string, state: Writing | null) => {
  const { [id]: _before, ...others } = writing;
  writing = state ? { ...others, [id]: state } : others;
  listeners.forEach((listener) => listener());
};
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

async function post(id: string, language: 'de' | 'en', preferences: FoodPreferences): Promise<ImportedDraft | RecipeProblem> {
  const kept = ideaKept(id);
  if (!kept) return 'failed';
  const { title, minutes, note, kind, buy, about } = kept;
  // Longer than the server gives the model
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), 55_000);
  try {
    const response = await fetch('/idea-recipe', {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...(await sessionHeaders()) },
      body: JSON.stringify({ ...eatsOf(preferences), language, known: about, idea: { title, minutes, note, kind, buy } }),
      signal: stop.signal,
    });
    try {
      const body = (await response.json()) as { draft?: ImportedDraft; error?: string; reason?: string };
      if (response.ok && body.draft && Array.isArray(body.draft.ingredients) && Array.isArray(body.draft.steps)) return body.draft;
      if (body.error === 'limit' || body.error === 'busy') return body.error;
      console.warn(`No recipe for the idea: ${body.error ?? response.status}${body.reason ? ` (${body.reason})` : ''}`);
    } catch {
      // Not our answer
    }
    return 'failed';
  } catch {
    return stop.signal.aborted ? 'failed' : 'offline';
  } finally {
    clearTimeout(timer);
  }
}

/** One that didn't work is tried again by itself when its page is opened, however long ago it was. */
const forgetProblem = (id: string) => {
  if (writing[id] && !writing[id].busy) setWriting(id, null);
};

async function write(id: string, language: 'de' | 'en', preferences: FoodPreferences) {
  if (writing[id]?.busy) return;
  setWriting(id, { busy: true, problem: writing[id]?.problem ?? null });
  const answer = await post(id, language, preferences);
  if (typeof answer === 'string') return setWriting(id, { busy: false, problem: answer });
  changeIdea(id, { recipe: recipeFromDraft(answer, null) });
  setWriting(id, null);
}

/** An idea by its id, with its recipe once written; written if it isn't yet while `on` (its page is in front). */
export function useIdeaRecipe(id: string, on: boolean, language: 'de' | 'en', preferences: FoodPreferences): { idea: KeptIdea | null; problem: RecipeProblem | null; busy: boolean; retry: () => void } {
  const idea = ideaIn(useSession(), id) ?? null;
  const state = useSyncExternalStore(subscribe, () => writing[id], () => undefined);
  const needed = on && !!idea && !idea.recipe && !state;
  // Before the one that writes: forgotten on the way in and out
  useEffect(() => {
    forgetProblem(id);
    return () => forgetProblem(id);
  }, [id]);
  useEffect(() => {
    if (needed) void write(id, language, preferences);
    // Once per idea, with what holds as it is opened
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [needed, id]);
  return { idea, problem: state?.problem ?? null, busy: state?.busy ?? false, retry: useCallback(() => void write(id, language, preferences), [id, language, preferences]) };
}

/** Keeps what was worked out of an idea's recipe with it, as the repository does for a saved one. */
export async function keepIdeaNutrition(id: string, nutrition: RecipeNutrition | null): Promise<boolean> {
  const recipe = ideaKept(id)?.recipe;
  if (!recipe) return false;
  changeIdea(id, { recipe: { ...recipe, nutrition } });
  return true;
}

/** As the page comes in front: an idea whose saved recipe has been deleted since can be saved again. */
export function useSavedIdeas() {
  const repository = useRecipeRepository();
  const saved = ideasOf(useSession())
    .flatMap(({ id, savedId }) => (savedId ? [`${id} ${savedId}`] : [])).join();
  useFocusEffect(
    useCallback(() => {
      for (const each of saved ? saved.split(',') : []) {
        const [id, savedId] = each.split(' ');
        void repository.get(savedId).then((recipe) => {
          if (!recipe) changeIdea(id, { savedId: undefined });
        });
      }
    }, [repository, saved]),
  );
}

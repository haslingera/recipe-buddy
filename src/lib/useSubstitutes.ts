// Looking up what an ingredient does and what can replace it, for the recipe page's sheet. An answer stays on this
// device (never synced), so the second look is at once and works offline; an edited recipe is another question.
import { getLocales } from 'expo-localization';
import { useCallback, useEffect, useState } from 'react';

import type { Language } from '@/i18n';
import type { Recipe } from '@/types/recipe';

import { sessionHeaders } from './account';
import { formatIngredientLine } from './ingredient';
import { requestKey, type SubstituteAnswer, type SubstituteRequest } from './substitutes';

export type SubstituteProblem = 'offline' | 'limit' | 'failed';
export type SubstituteState = { answer: SubstituteAnswer } | { problem: SubstituteProblem } | 'loading';

const storageKey = 'recipe.substitutes';
/** How many answers are kept, the newest. */
const keep = 80;

type Kept = [key: string, answer: SubstituteAnswer][];

function kept(): Kept {
  try {
    const parsed = JSON.parse(localStorage.getItem(storageKey) ?? '[]') as unknown;
    return Array.isArray(parsed) ? (parsed as Kept) : [];
  } catch {
    return [];
  }
}

function remember(key: string, answer: SubstituteAnswer) {
  try {
    localStorage.setItem(storageKey, JSON.stringify([[key, answer], ...kept().filter(([other]) => other !== key)].slice(0, keep)));
  } catch {
    // Storage unavailable: asked again next time
  }
}

/** The region set on the device ("AT"), not where it is; null when it has none. */
function country(): string | null {
  return getLocales().map((locale) => locale.regionCode).find((code) => code && /^[A-Z]{2}$/.test(code)) ?? null;
}

export function substituteRequest(recipe: Recipe, index: number, language: Language): SubstituteRequest {
  return {
    language,
    country: country(),
    // As long as the server takes them (`substitutesBody`): a very long text is cut rather than refused
    title: recipe.title.slice(0, 300),
    servings: recipe.servings,
    ingredients: recipe.ingredients.map((ingredient) => formatIngredientLine(ingredient, language).slice(0, 300)),
    steps: recipe.steps.slice(0, 80).map((step) => step.text.slice(0, 4000)),
    index,
  };
}

async function ask(request: SubstituteRequest): Promise<Exclude<SubstituteState, 'loading'>> {
  let response: Response;
  // Longer than the server gives the model
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), 45_000);
  try {
    response = await fetch('/substitutes', {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...(await sessionHeaders()) },
      body: JSON.stringify(request),
      signal: stop.signal,
    });
  } catch {
    // Out of time is not out of reach: the model was too slow
    return { problem: stop.signal.aborted ? 'failed' : 'offline' };
  } finally {
    clearTimeout(timer);
  }
  try {
    const body = (await response.json()) as { answer?: SubstituteAnswer; error?: string; reason?: string };
    if (response.ok && body.answer) return { answer: body.answer };
    if (body.error === 'limit') return { problem: 'limit' };
    console.warn(`Finding substitutes failed: ${body.error ?? response.status}${body.reason ? ` (${body.reason})` : ''}`);
  } catch {
    // Not the server's own answer
  }
  return { problem: 'failed' };
}

/** The answer to `request`, asked as the sheet opens. `made` is a made-up one (the screen atlas), and nothing is asked. */
export function useSubstitutes(request: SubstituteRequest, made?: SubstituteState): [SubstituteState, retry: () => void] {
  const key = requestKey(request);
  const [state, setState] = useState<SubstituteState>(() => {
    const known = made ? undefined : kept().find(([each]) => each === key)?.[1];
    return known ? { answer: known } : 'loading';
  });
  const [round, setRound] = useState(0);
  const asking = !made && state === 'loading';
  useEffect(() => {
    if (!asking) return;
    let gone = false;
    ask(request).then((next) => {
      // Kept also when the sheet was closed meanwhile
      if ('answer' in next) remember(key, next.answer);
      if (!gone) setState(next);
    });
    return () => {
      gone = true;
    };
    // Once per question and retry; `request` is new on every render
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [asking, key, round]);
  const retry = useCallback(() => {
    setState('loading');
    setRound((count) => count + 1);
  }, []);
  return [made ?? state, retry];
}

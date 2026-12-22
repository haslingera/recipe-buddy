// A round of tidying up the tags (/tidy-tags): the questions the server suggests, asked one at a time, each answer
// written straight away and taken back with "Go back". What is asked and written is worked out in `tagTidy.ts`.
import { useCallback, useEffect, useRef, useState } from 'react';

import { useRecipeRepository } from '@/db';
import { useLanguage } from '@/i18n';
import type { AppliedTagChange } from '@/lib/tags';
import { minRecipes, openRecipes, questionKeys, questionsFor, tidyChanges, tidyRecipe, tidyRecipes, type TidyAnswer, type TidyQuestion } from '@/lib/tagTidy';
import { shownIn, type AppLanguage } from '@/lib/translation';
import type { Recipe } from '@/types/recipe';

import { sessionHeaders } from './account';
import { useTagChanges, useTagRecipes } from './useTags';

/** A question as its card shows it: held still while the answer is written, so the card slides off as it was. */
export type TidyCard = {
  question: TidyQuestion;
  /** The recipes it is about, by title. */
  recipes: { id: string; title: string }[];
  /** For a merge, how many recipes have the tag that stays. For an add, whether nobody uses the tag yet. */
  toCount: number;
  fresh: boolean;
  /** Recipes whose tick was taken away, when it is asked again. */
  leftOut: ReadonlySet<string>;
  /** How many questions come after it. */
  left: number;
};

export type TidyStage =
  | { name: 'reading' }
  | { name: 'asking'; card: TidyCard; first: boolean }
  | { name: 'done'; changed: boolean }
  | { name: 'undone' | 'nothing' | 'offline' | 'limit' };

type Given = { index: number; yes: boolean; leftOut: ReadonlySet<string>; applied: AppliedTagChange[]; keys: string[] };

// Questions answered with no, on this device
const declinedKey = 'tagTidy.declined';
const maxDeclinedKept = 2000;

function readDeclined(): string[] {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(declinedKey) ?? '[]');
    return Array.isArray(stored) ? stored.filter((key) => typeof key === 'string') : [];
  } catch {
    return [];
  }
}

function writeDeclined(keys: string[]) {
  try {
    localStorage.setItem(declinedKey, JSON.stringify(keys.slice(-maxDeclinedKept)));
  } catch {
    // Without storage a question may be asked again
  }
}

async function suggestions(recipes: Recipe[], language: AppLanguage): Promise<TidyAnswer[] | 'offline' | 'limit'> {
  const keep = readDeclined().flatMap((key) => (key.startsWith('remove:') ? [key.slice('remove:'.length)] : []));
  const body = JSON.stringify({ language, recipes: recipes.map((recipe) => tidyRecipe(recipe, language)), keep: keep.slice(-300) });
  let response: Response;
  // A connection that hangs is no connection. Longer than the server gives the model
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), 90_000);
  try {
    response = await fetch('/tag-suggestions', { method: 'POST', headers: { 'content-type': 'application/json', ...(await sessionHeaders()) }, body, signal: stop.signal });
  } catch {
    return 'offline';
  } finally {
    clearTimeout(timer);
  }
  try {
    const answer = (await response.json()) as { suggestions?: TidyAnswer[]; error?: string; reason?: string };
    if (response.ok && Array.isArray(answer.suggestions)) return answer.suggestions;
    console.warn(`Tidying the tags failed: ${answer.error ?? response.status}${answer.reason ? ` (${answer.reason})` : ''}`);
  } catch {
    // Not the server's own answer
  }
  return 'limit';
}

/** `paused` asks nothing (the screen atlas shows made-up questions). */
export function useTagTidy({ paused = false }: { paused?: boolean } = {}) {
  const { language } = useLanguage();
  const repository = useRecipeRepository();
  const { recipes, collection, editable } = useTagRecipes({ shown: 'kept' });
  const { write, undo } = useTagChanges(null, null);
  const [stage, setStage] = useState<TidyStage>({ name: 'reading' });
  const round = useRef<{ ids: Set<string>; questions: TidyQuestion[]; fresh: Set<string>; given: Given[] }>({ ids: new Set(), questions: [], fresh: new Set(), given: [] });
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  /** The set's recipes as they are now, so an answer never writes over a sync or the answer before it. */
  const now = useCallback(async () => (await repository.list()).filter((recipe) => round.current.ids.has(recipe.id)), [repository]);

  /** The question at `index` or the next one still open, as its card; null when none is left. */
  const cardFrom = useCallback(
    (index: number, current: Recipe[]): { index: number; card: TidyCard } | null => {
      const { questions, fresh, given } = round.current;
      const open = questions.map((question, at) => ({ question, at, about: at < index ? [] : openRecipes(question, current, language) })).filter(({ about }) => about.length > 0);
      const [next] = open;
      if (!next) return null;
      const { question, about, at } = next;
      return {
        index: at,
        card: {
          question,
          recipes: about.map((recipe) => ({ id: recipe.id, title: shownIn(recipe, language).title })),
          toCount: question.kind === 'merge' ? current.filter((recipe) => shownIn(recipe, language).tags.includes(question.to)).length : 0,
          fresh: question.kind === 'add' && fresh.has(question.tag),
          leftOut: given.find((answer) => answer.index === at)?.leftOut ?? new Set(),
          left: open.length - 1,
        },
      };
    },
    [language],
  );

  const at = useRef(0);
  const show = useCallback((next: { index: number; card: TidyCard }) => {
    at.current = next.index;
    setStage({ name: 'asking', card: next.card, first: round.current.given.length === 0 });
  }, []);

  const read = useCallback(
    async (all: Recipe[]) => {
      setStage({ name: 'reading' });
      const asked = tidyRecipes(all, language);
      // Enough recipes, but most still wait for their translation: they weren't read, so nothing is said about their tags
      if (asked.length < minRecipes) return setStage({ name: all.length < minRecipes ? 'nothing' : 'limit' });
      const answer = await suggestions(asked, language);
      if (!alive.current) return;
      if (typeof answer === 'string') return setStage({ name: answer });
      const used = new Set(asked.flatMap((recipe) => shownIn(recipe, language).tags));
      const questions = questionsFor(answer, asked, language, new Set(readDeclined()));
      round.current = {
        ids: new Set(all.map((recipe) => recipe.id)),
        questions,
        fresh: new Set(questions.flatMap((question) => (question.kind === 'add' && !used.has(question.tag) ? [question.tag] : []))),
        given: [],
      };
      const first = cardFrom(0, await now());
      if (!alive.current) return;
      if (first) show(first);
      else setStage({ name: 'nothing' });
    },
    [language, cardFrom, now, show],
  );

  // Once, as soon as the recipes are there
  const started = useRef(false);
  useEffect(() => {
    if (paused || started.current || !recipes) return;
    started.current = true;
    // In a set only viewed there is no way in, only the address
    Promise.resolve(editable ? recipes : []).then(read);
  }, [paused, recipes, editable, read]);

  /** Writes the answer; the returned function shows what comes next, once the card is gone, and says which. */
  const answer = useCallback(
    async (yes: boolean, leftOut: ReadonlySet<string>): Promise<() => 'asking' | 'done'> => {
      const { questions, given } = round.current;
      const question = questions[at.current];
      const before = await now();
      const applied = yes ? await write(tidyChanges(question, before, language, leftOut), before) : [];
      // A no, and each recipe left out of a yes, isn't asked about again
      const keys = !yes ? questionKeys(question) : question.kind === 'add' ? questionKeys({ ...question, recipes: question.recipes.filter((id) => leftOut.has(id)) }) : [];
      if (keys.length) writeDeclined([...readDeclined(), ...keys]);
      given.push({ index: at.current, yes, leftOut, applied, keys });
      const next = cardFrom(at.current + 1, await now());
      return () => {
        if (next) show(next);
        else setStage({ name: 'done', changed: given.some((each) => each.applied.length > 0) });
        return next ? 'asking' : 'done';
      };
    },
    [cardFrom, language, now, show, write],
  );

  /** Takes the last answer back and asks again. `onShow` is told which it was as its card is shown, for the side it comes back from. */
  const goBack = useCallback(async (onShow: (yes: boolean) => void) => {
    const last = round.current.given[round.current.given.length - 1];
    if (!last) return;
    await undo({ applied: last.applied });
    if (last.keys.length) {
      const gone = new Set(last.keys);
      writeDeclined(readDeclined().filter((key) => !gone.has(key)));
    }
    const again = cardFrom(last.index, await now());
    round.current.given.pop();
    if (!again) return;
    onShow(last.yes);
    show({ ...again, card: { ...again.card, leftOut: last.leftOut } });
  }, [cardFrom, now, show, undo]);

  /** Every answer of the round taken back, the last one first. What was kept stays remembered. */
  const undoAll = useCallback(async () => {
    const { given } = round.current;
    // Each is let go only once it is undone, so a failure can be tried again
    while (given.length) {
      await undo({ applied: given[given.length - 1].applied });
      given.pop();
    }
    setStage({ name: 'undone' });
  }, [undo]);

  return {
    stage,
    recipeCount: recipes ? tidyRecipes(recipes, language).length : null,
    /** Who else sees the changes. */
    others: collection?.others ?? [],
    answer,
    goBack,
    undoAll,
    tryAgain: () => read(recipes ?? []),
  };
}

// A round of tidying up the tags (/tidy-tags): the questions the server suggests, asked one at a time, each answer
// written a moment after it is given and taken back with "Go back". What is asked and written is worked out in `tagTidy.ts`.
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { useRecipeRepository } from '@/db';
import { useLanguage } from '@/i18n';
import type { AppliedTagChange } from '@/lib/tags';
import { minRecipes, openRecipes, questionKeys, questionsFor, tidyChanges, tidyRecipe, tidyRecipes, withChanges, type TidyAnswer, type TidyQuestion } from '@/lib/tagTidy';
import { shownIn, type AppLanguage } from '@/lib/translation';
import type { Recipe } from '@/types/recipe';

import { sessionHeaders } from './account';
import { useTagChanges, useTagRecipes } from './useTags';

/** A question as its card shows it: held still while the answer is written, so the card slides off as it was. */
export type TidyCard = {
  question: TidyQuestion;
  /** The recipes it is about, by title. */
  recipes: { id: string; title: string }[];
  /** For an add, whether nobody uses the tag yet. */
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

/** An answer. `before` are the round's recipes as they were; `applied` what was written, null until it is. */
type Given = {
  index: number;
  yes: boolean;
  leftOut: ReadonlySet<string>;
  keys: string[];
  before: Recipe[];
  changes: boolean;
  state: 'waiting' | 'writing' | 'written';
  applied: AppliedTagChange[];
};

// An answer is written once the next card is in its place and nothing moves
const writeDelay = 500;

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

function forget(keys: string[]) {
  if (!keys.length) return;
  const gone = new Set(keys);
  writeDeclined(readDeclined().filter((key) => !gone.has(key)));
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

/**
 * `paused` asks nothing (the screen atlas shows made-up questions). The next question never waits for the answer to be
 * stored: it is worked out from the round's own copy of the recipes, and the answer is written a moment later, on all
 * its recipes at once. `onFailed` is told when that didn't work; the question is then asked again.
 */
export function useTagTidy({ paused = false, onFailed }: { paused?: boolean; onFailed: () => void }) {
  const { language } = useLanguage();
  const repository = useRecipeRepository();
  const { recipes, collection, editable } = useTagRecipes({ shown: 'kept' });
  const { write, undo } = useTagChanges(null, null);
  const [stage, setStage] = useState<TidyStage>({ name: 'reading' });
  const round = useRef<{ ids: Set<string>; recipes: Recipe[]; questions: TidyQuestion[]; fresh: Set<string>; given: Given[] }>({ ids: new Set(), recipes: [], questions: [], fresh: new Set(), given: [] });
  const alive = useRef(true);
  /** The set's recipes as they are stored now, so an answer never writes over a sync or the answer before it. */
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
        recipes: all,
        questions,
        fresh: new Set(questions.flatMap((question) => (question.kind === 'add' && !used.has(question.tag) ? [question.tag] : []))),
        given: [],
      };
      const stored = await now();
      if (!alive.current) return;
      round.current.recipes = stored;
      const first = cardFrom(0, stored);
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

  // One after the other: what is written and taken back
  const jobs = useRef(Promise.resolve());
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  /** Writes the answers still waiting, each worked out again from the recipes as they are stored by now. */
  const save = useCallback(() => {
    clearTimeout(timer.current);
    jobs.current = jobs.current.then(async () => {
      const { given, questions } = round.current;
      for (let each = given.find(({ state }) => state === 'waiting'); each; each = given.find(({ state }) => state === 'waiting')) {
        each.state = 'writing';
        try {
          const before = await now();
          each.applied = await write(tidyChanges(questions[each.index], before, language, each.leftOut), before);
          each.state = 'written';
        } catch (error) {
          console.warn('Storing an answer failed', error);
          const place = given.indexOf(each);
          // Taken back meanwhile: nothing to store anyway
          if (place < 0) continue;
          // Asked again, and so are the ones after it
          given.splice(place).forEach(({ keys }) => forget(keys));
          round.current.recipes = each.before;
          const again = cardFrom(each.index, each.before);
          if (!alive.current || !again) return;
          show({ ...again, card: { ...again.card, leftOut: each.leftOut } });
          return onFailed();
        }
      }
    });
    return jobs.current;
  }, [cardFrom, language, now, onFailed, show, write]);

  // Left or put away, nothing waits any longer
  const latest = useRef(save);
  useEffect(() => {
    latest.current = save;
  }, [save]);
  useEffect(() => {
    alive.current = true;
    const appState = AppState.addEventListener('change', (state) => {
      if (state !== 'active') latest.current();
    });
    return () => {
      alive.current = false;
      appState.remove();
      latest.current();
    };
  }, []);

  /** Takes the answer; the returned function shows what comes next, once the card is gone, and says which. */
  const answer = useCallback(
    (yes: boolean, leftOut: ReadonlySet<string>): (() => 'asking' | 'done') => {
      const { questions, given, recipes: before } = round.current;
      const question = questions[at.current];
      const changes = yes ? tidyChanges(question, before, language, leftOut) : [];
      // A no, and each recipe left out of a yes, isn't asked about again
      const keys = !yes ? questionKeys(question) : question.kind === 'add' ? questionKeys({ ...question, recipes: question.recipes.filter((id) => leftOut.has(id)) }) : [];
      if (keys.length) writeDeclined([...readDeclined(), ...keys]);
      const own: Given = { index: at.current, yes, leftOut, keys, before, changes: changes.length > 0, state: changes.length ? 'waiting' : 'written', applied: [] };
      given.push(own);
      round.current.recipes = withChanges(before, changes);
      const next = cardFrom(at.current + 1, round.current.recipes);
      clearTimeout(timer.current);
      // The last one at once: "All tidy" is only said of what is stored or about to be
      if (next) timer.current = setTimeout(save, writeDelay);
      else save();
      return () => {
        // An answer before it couldn't be stored, and that question is there again
        if (!given.includes(own)) return 'asking';
        if (next) show(next);
        else setStage({ name: 'done', changed: given.some((each) => each.changes) });
        return next ? 'asking' : 'done';
      };
    },
    [cardFrom, language, save, show],
  );

  /** Takes the last answer back and asks again. Returns the answer it was, for the side its card comes back from. */
  const goBack = useCallback((): boolean | null => {
    const last = round.current.given.pop();
    if (!last) return null;
    forget(last.keys);
    round.current.recipes = last.before;
    if (last.state !== 'waiting') {
      jobs.current = jobs.current.then(async () => {
        try {
          if (last.applied.length) await undo({ applied: last.applied });
        } catch (error) {
          console.warn('Taking an answer back failed', error);
          if (alive.current) onFailed();
        }
      });
    }
    const again = cardFrom(last.index, last.before);
    if (again) show({ ...again, card: { ...again.card, leftOut: last.leftOut } });
    return last.yes;
  }, [cardFrom, onFailed, show, undo]);

  /** Every answer of the round taken back, the last one first. What was kept stays remembered. */
  const undoAll = useCallback(async () => {
    await save();
    const { given } = round.current;
    // Each is let go only once it is undone, so a failure can be tried again
    while (given.length) {
      const { applied } = given[given.length - 1];
      if (applied.length) await undo({ applied });
      given.pop();
    }
    setStage({ name: 'undone' });
  }, [save, undo]);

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

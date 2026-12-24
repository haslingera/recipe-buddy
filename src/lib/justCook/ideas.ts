// What is asked for the ideas of Just cook (step 4), and what comes back. Pure, so it is tested with `npm test`.
import type { RecipeInput } from '../../types/recipe';
import { dishKind, dishKinds, type DishKind } from '../dishDrawing';
import { diets, exclusions, maxDislikes, type Diet, type Exclusion } from '../diet/diet';

/** A dish that could be cooked, only by name: its recipe is written when it is opened. */
export type Idea = { title: string; /** In all, from start to table. */ minutes: number; /** What it is like, in a few words. */ note: string; /** The drawing that shows it. */ kind: DishKind };

export type IdeasRequest = {
  language: 'de' | 'en';
  /** What goes in, by name. */
  things: string[];
  /** The flavour's name, and what of it is in the cupboard. */
  flavour: string;
  jars: string[];
  diet: Diet;
  without: Exclusion[];
  dislikes: string[];
  /** The titles that are there already, for more of them. */
  seen: string[];
};

/** An idea as it is kept on the device, with its recipe once it was opened, and the saved one's id once it was saved. */
export type KeptIdea = Idea & { id: string; recipe?: RecipeInput; savedId?: string };

/** What writing an idea's recipe takes: the dish it was thought up for, and the idea. */
export type RecipeRequest = IdeasRequest & { idea: Idea };

const ownIds = 'idea-';
/** What an idea's recipe goes by where a saved one goes by its id: its ticks and timers. */
export const ideaRecipeId = (id: string) => `${ownIds}${id}`;
/** The idea such an id means, or null for a saved recipe's. */
export const ideaOfRecipeId = (id: string) => (id.startsWith(ownIds) ? id.slice(ownIds.length) : null);

/** Shown at a time. */
export const ideasAtOnce = 3;
/** The first ones, and once more. All are asked for at once, so more of them are there without another question. */
export const mostIdeas = 2 * ideasAtOnce;

/** Ideas are kept for as long as this is the same: the dish, its flavour, what someone eats and the language. */
export const ideasKey = ({ seen: _seen, ...asked }: IdeasRequest) => JSON.stringify([asked.language, asked.things, asked.flavour, asked.jars, asked.diet, asked.without, asked.dislikes]);

const line = (value: unknown, most: number): string | null => {
  if (typeof value !== 'string') return null;
  const text = value.replace(/\s+/g, ' ').trim();
  return text && text.length <= most ? text : null;
};

const loose = (title: string) => title.toLocaleLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

/** What of `value` is an idea, without one that is there already (`seen`). */
export function ideasIn(value: unknown, seen: string[] = []): Idea[] {
  const there = new Set(seen.map(loose));
  return (Array.isArray(value) ? value : []).flatMap((each: Partial<Record<keyof Idea, unknown>> | null) => {
    const title = line(each?.title, 120)?.replace(/\.$/, '');
    const note = line(each?.note, 120);
    const minutes = Math.round(Number(each?.minutes));
    if (!title || !note || !(minutes >= 1 && minutes <= 24 * 60) || there.has(loose(title))) return [];
    there.add(loose(title));
    const kind = dishKinds.find((known) => known === each?.kind) ?? dishKind(title, []);
    return [{ title, minutes, note, kind }];
  });
}

const texts = (value: unknown, count: number, most: number): value is string[] =>
  Array.isArray(value) && value.length <= count && value.every((each) => typeof each === 'string' && each.trim() !== '' && each.length <= most);

/** The request, or null if it isn't what the app sends. */
export function ideasBody(body: unknown): IdeasRequest | null {
  const { language, things, flavour, jars, diet, without, dislikes, seen } = (body ?? {}) as Record<string, unknown>;
  if (language !== 'de' && language !== 'en') return null;
  if (!texts(things, mostThings, longestName) || !things.length || !texts(jars, 10, longestName) || !texts(dislikes, maxDislikes, longestName) || !texts(seen, mostIdeas - 1, 120)) return null;
  if (typeof flavour !== 'string' || flavour.length > longestName) return null;
  const eats = diets.find((each) => each === diet);
  if (!eats || !Array.isArray(without) || !without.every((each) => exclusions.includes(each))) return null;
  return { language, things, flavour, jars, diet: eats, without: without as Exclusion[], dislikes, seen };
}

/** The same for the recipe of an idea. */
export function recipeBody(body: unknown): RecipeRequest | null {
  const asked = ideasBody(body);
  const [idea] = ideasIn([(body as { idea?: unknown } | null)?.idea]);
  return asked && idea ? { ...asked, idea } : null;
}

/** As much as the server takes: a longer name is cut and what is over is left out, rather than refused. */
export const mostThings = 40;
export const longestName = 80;

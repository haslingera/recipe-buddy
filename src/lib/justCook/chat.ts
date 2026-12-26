// The conversation of Just cook: what is said, what was understood so far, and what is asked of the server and comes
// back. Pure, so it is tested with `npm test`.
import type { RecipeInput } from '../../types/recipe';
import { dishKind, dishKinds, type DishKind } from '../dishDrawing';
import { diets, exclusions, maxDislikes, type Diet, type Exclusion, type FoodPreferences } from '../diet/diet';

/** What makes a dish a meal, and what makes it interesting. */
export const mealParts = ['vegetable', 'protein', 'carbs'] as const;
export const interestingParts = ['fat', 'acid', 'crunch'] as const;
export const parts = [...mealParts, ...interestingParts] as const;
export type Part = (typeof parts)[number];

/**
 * What an answer asks or brings: the three questions, the three goes of building the dish, the ideas. `talk` answers
 * something else (a "why", a question about an idea) and leaves the question before it open.
 */
export const stages = ['home', 'where', 'shop', 'meal', 'interesting', 'taste', 'ideas', 'talk'] as const;
export type Stage = (typeof stages)[number];

/** What was understood so far. It goes along with every question and comes back with every answer. */
export type Known = {
  /** What is at home, by name. */
  have: string[];
  /** Where to: a place, a mood, any wish, as it was said. */
  place: string | null;
  /** Whether going shopping is fine; null while nobody said. */
  shopping: boolean | null;
  /** What the dish has for each part, once it was settled. Empty text: left out on purpose. */
  dish: Partial<Record<Part, string>>;
  /** The spices, as they were agreed on. */
  taste: string | null;
  /** Spices and sauces that aren't in the cupboard. */
  missing: string[];
  /** Anything else ("milder", "no oven"). */
  wishes: string[];
};
export const nothingKnown: Known = { have: [], place: null, shopping: null, dish: {}, taste: null, missing: [], wishes: [] };

/** A dish that could be cooked, only by name: its recipe is written when it is opened. */
export type Idea = {
  title: string;
  /** In all, from start to table. */
  minutes: number;
  /** What it is like, in a few words. */
  note: string;
  /** The drawing that shows it. */
  kind: DishKind;
  /** What it needs that wasn't said to be at home. */
  buy: string[];
};
/** An idea as it is kept on the device: with what it was thought up for, its recipe once it was opened, and the saved one's id once it was saved. */
export type KeptIdea = Idea & { id: string; about: Known; recipe?: RecipeInput; savedId?: string };

export type Card = { kind: 'meal' | 'interesting'; rows: { part: Part; /** Null: still missing. */ name: string | null }[] } | { kind: 'taste'; groups: { name: string; spices: string }[] };

export type Message = { id: string; from: 'me' | 'app'; text: string; card?: Card; ideas?: KeptIdea[] };

export type Chat = {
  /** Chooses which places are suggested, so they change from one conversation to the next but not within one. */
  seed: number;
  messages: Message[];
  known: Known;
  /** The question that is open. */
  stage: Stage;
  /** The answers the model suggests to it. */
  answers: string[];
  /** The last answer only talked: its own suggestions count, not the stage's. */
  talked: boolean;
};

type Eats = { diet: Diet; without: Exclusion[]; dislikes: string[] };
type Turn = { from: 'me' | 'app'; text: string };
export type ChatRequest = Eats & {
  language: 'de' | 'en';
  turns: Turn[];
  known: Known;
  stage: Stage;
  /** They asked for ideas now, whatever is still open. */
  ideasNow: boolean;
  /** Titles of ideas shown lately, to be left out. */
  seen: string[];
};
export type ChatAnswer = { say: string; next: Stage; known: Known; card?: Card; answers: string[]; ideas?: Idea[] };

/** What writing an idea's recipe takes. */
export type RecipeRequest = Eats & { language: 'de' | 'en'; known: Known; idea: Idea };

const ownIds = 'idea-';
/** What an idea's recipe goes by where a saved one goes by its id: its ticks and timers. */
export const ideaRecipeId = (id: string) => `${ownIds}${id}`;
/** The idea such an id means, or null for a saved recipe's. */
export const ideaOfRecipeId = (id: string) => (id.startsWith(ownIds) ? id.slice(ownIds.length) : null);

/** Shown at a time. */
export const ideasAtOnce = 3;
/** An idea needs at most this many things from the shop. */
export const mostToBuy = 3;
/** Titles kept so that the same dishes don't come again. */
export const mostSeen = 30;
/** As long as a message may get. */
export const longestMessage = 500;
const mostTurns = 24;
const longestTurn = 900;
const longestName = 80;
const mostNames = 40;

const line = (value: unknown, most: number): string | null => {
  if (typeof value !== 'string') return null;
  const text = value.replace(/\s+/g, ' ').trim();
  return text && text.length <= most ? text : null;
};
/** Names in a list, each once; what isn't one is left out. */
const names = (value: unknown, count: number, most = longestName): string[] =>
  [...new Set((Array.isArray(value) ? value : []).flatMap((each) => line(each, most) ?? []))].slice(0, count);

const loose = (title: string) => title.toLocaleLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

/** What of `value` is an idea, without one that was there already (`seen`). */
export function ideasIn(value: unknown, seen: string[] = []): Idea[] {
  const there = new Set(seen.map(loose));
  return (Array.isArray(value) ? value : []).flatMap((each: Partial<Record<keyof Idea, unknown>> | null) => {
    const title = line(each?.title, 120)?.replace(/\.$/, '');
    const note = line(each?.note, 120);
    const minutes = Math.round(Number(each?.minutes));
    if (!title || !note || !(minutes >= 1 && minutes <= 24 * 60) || there.has(loose(title))) return [];
    there.add(loose(title));
    const kind = dishKinds.find((known) => known === each?.kind) ?? dishKind(title, []);
    return [{ title, minutes, note, kind, buy: names(each?.buy, 12) }];
  });
}

/** What was understood, as far as `value` says it. */
export function knownIn(value: unknown): Known {
  const { have, place, shopping, dish, taste, missing, wishes } = (value ?? {}) as Record<string, unknown>;
  const settled = (dish ?? {}) as Record<string, unknown>;
  return {
    have: names(have, mostNames),
    place: line(place, longestMessage),
    shopping: typeof shopping === 'boolean' ? shopping : null,
    dish: Object.fromEntries(
      parts.flatMap((part) => {
        const name = settled[part] === '' ? '' : line(settled[part], 120);
        return name === null ? [] : [[part, name]];
      }),
    ),
    taste: line(taste, 200),
    missing: names(missing, mostNames),
    wishes: names(wishes, 20, 200),
  };
}

/** A card with all it has to show, or null. */
export function cardIn(value: unknown): Card | null {
  const { kind, rows, groups } = (value ?? {}) as { kind?: unknown; rows?: unknown; groups?: unknown };
  if (kind === 'taste') {
    const found = (Array.isArray(groups) ? groups : []).flatMap((each: { name?: unknown; spices?: unknown } | null) => {
      const name = line(each?.name, 60);
      const spices = line(Array.isArray(each?.spices) ? each.spices.join(', ') : each?.spices, 160);
      return name && spices ? [{ name, spices }] : [];
    });
    return found.length >= 2 ? { kind, groups: found.slice(0, 3) } : null;
  }
  if (kind !== 'meal' && kind !== 'interesting') return null;
  const given = (Array.isArray(rows) ? rows : []) as ({ part?: unknown; name?: unknown } | null)[];
  // Always all three, in their order: the card shows how a dish is made
  const all = (kind === 'meal' ? mealParts : interestingParts).map((part) => ({ part, name: line(given.find((each) => each?.part === part)?.name, 120) }));
  return all.some(({ name }) => name) || kind === 'meal' ? { kind, rows: all } : null;
}

/** What the server (or the model) answered, or null when it doesn't hold what it says. */
export function answerIn(value: unknown, { known: before, ideasNow, seen }: Pick<ChatRequest, 'known' | 'ideasNow' | 'seen'>): ChatAnswer | null {
  const given = (value ?? {}) as Record<string, unknown>;
  const said = line(given.say, 900);
  const say = said && said[0].toLocaleUpperCase() + said.slice(1);
  const next = stages.find((each) => each === given.next);
  if (!say || !next || (ideasNow && next !== 'ideas')) return null;
  const known = given.known && typeof given.known === 'object' ? knownIn(given.known) : before;
  const answers = names(given.answers, 3, 40);
  if (next === 'ideas') {
    const fits = ({ buy }: Idea) => buy.length <= (known.shopping === false ? 0 : mostToBuy);
    const ideas = ideasIn(given.ideas, seen).filter(fits).slice(0, ideasAtOnce);
    return ideas.length ? { say, next, known, answers: [], ideas } : null;
  }
  if (next === 'meal' || next === 'interesting' || next === 'taste') {
    const card = cardIn({ ...((given.card ?? {}) as object), kind: next });
    // What is known to be there isn't shown as missing, whatever the model's card says
    if (card && card.kind !== 'taste') card.rows = card.rows.map(({ part, name }) => ({ part, name: name ?? (known.dish[part] || null) }));
    return card ? { say, next, known, card, answers } : null;
  }
  return { say, next, known, answers };
}

/** What the model reads of the conversation: the cards and ideas as words, the last turns only. */
export function turnsOf(messages: Message[]): Turn[] {
  return messages.slice(-mostTurns).map(({ from, text, card, ideas }) => {
    const shown = !card
      ? ''
      : card.kind === 'taste'
        ? ` [${card.groups.map(({ name, spices }) => `${name}: ${spices}`).join('; ')}]`
        : ` [${card.rows.map(({ part, name }) => `${part}: ${name ?? '?'}`).join('; ')}]`;
    const dishes = ideas?.length ? ` [${ideas.map(({ title }) => title).join('; ')}]` : '';
    return { from, text: `${text}${shown}${dishes}`.slice(0, longestTurn) };
  });
}

export const eatsOf = ({ diet, without, dislikes }: FoodPreferences): Eats => ({ diet, without, dislikes: dislikes.map((each) => each.slice(0, longestName)) });

function eatsIn(body: Record<string, unknown>): (Eats & { language: 'de' | 'en' }) | null {
  const { language, diet, without, dislikes } = body;
  if (language !== 'de' && language !== 'en') return null;
  const eats = diets.find((each) => each === diet);
  if (!eats || !Array.isArray(without) || !without.every((each) => exclusions.includes(each))) return null;
  if (!Array.isArray(dislikes) || dislikes.length > maxDislikes || !dislikes.every((each) => line(each, longestName))) return null;
  return { language, diet: eats, without: without as Exclusion[], dislikes };
}

/** The question, or null if it isn't what the app sends. */
export function chatBody(body: unknown): ChatRequest | null {
  const given = (body ?? {}) as Record<string, unknown>;
  const eats = eatsIn(given);
  const { turns, stage, ideasNow, seen } = given;
  if (!eats || !Array.isArray(turns) || !turns.length || turns.length > mostTurns) return null;
  const said = turns.flatMap((each: Partial<Turn> | null): Turn[] =>
    (each?.from === 'me' || each?.from === 'app') && typeof each.text === 'string' && each.text.trim() && each.text.length <= longestTurn ? [{ from: each.from, text: each.text }] : [],
  );
  const open = stages.find((each) => each === stage);
  if (said.length !== turns.length || said[said.length - 1].from !== 'me' || !open) return null;
  return { ...eats, turns: said, known: knownIn(given.known), stage: open, ideasNow: ideasNow === true, seen: names(seen, mostSeen, 120) };
}

/** The same for the recipe of an idea. */
export function recipeBody(body: unknown): RecipeRequest | null {
  const given = (body ?? {}) as Record<string, unknown>;
  const eats = eatsIn(given);
  const [idea] = ideasIn([given.idea]);
  return eats && idea ? { ...eats, known: knownIn(given.known), idea } : null;
}

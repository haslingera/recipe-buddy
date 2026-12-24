// What is chosen in Just cook, kept on this device so nothing is lost when the phone closes the app. A day without use
// and it starts afresh. The jars someone doesn't have are kept for good: the cupboard is the same tomorrow.
import { useSyncExternalStore } from 'react';

import { thingKey, type Thing } from './dish';
import { flavours, type FlavourKey } from './flavours';
import { ideasBody, ideasIn, ideasKey, type Idea, type IdeasRequest, type KeptIdea } from './ideas';

export const steps = ['home', 'dish', 'flavour', 'ideas'] as const;
export type Step = (typeof steps)[number];

/**
 * `before`: ideas of an earlier dish whose recipe was written. The list shows them no more, but one may still be on the
 * stove, with a timer that leads back to it. `rounds`: how often three of the list were shown; the rest wait for "More ideas".
 */
type IdeasOfDay = { asked: IdeasRequest; list: KeptIdea[]; rounds: number; before?: KeptIdea[] };

export type Session = {
  step: Step;
  /** What is in the dish, in the order it was chosen. */
  things: Thing[];
  /**
   * What the person said is at home (`thingKey`). What was only chosen as the dish was built isn't here. One taken out of
   * the dish keeps its place here, so putting it straight back makes nothing of the slip.
   */
  home: string[];
  /** The flavour chosen; null while none was: then the one that suits best counts. */
  flavour: FlavourKey | null;
  /** The ideas, what they were asked for, and how often. */
  ideas: IdeasOfDay | null;
};

export const freshSession: Session = { step: 'home', things: [], home: [], flavour: null, ideas: null };

const sessionKey = 'justCook.session';
const jarsKey = 'justCook.missingJars';
const lasts = 24 * 60 * 60 * 1000;

const read = (key: string): unknown => {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null');
  } catch {
    return null;
  }
};
const store = (key: string, value: unknown) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Without storage it lasts until the app closes
  }
};

const isThing = (value: unknown): value is Thing => {
  const { id, name } = (value ?? {}) as { id?: unknown; name?: unknown };
  return (typeof id === 'string' || typeof name === 'string') && (id === undefined || typeof id === 'string') && (name === undefined || typeof name === 'string');
};

function ideasKept(value: unknown): Session['ideas'] {
  const { asked, list, rounds, before } = (value ?? {}) as { asked?: unknown; list?: unknown; rounds?: unknown; before?: unknown };
  const request = ideasBody(asked);
  const usable = (some: unknown) => (Array.isArray(some) ? some : []).flatMap((each: Partial<KeptIdea> | null): KeptIdea[] => {
    const [idea] = ideasIn([each]);
    if (!idea || typeof each?.id !== 'string') return [];
    const { id, recipe, savedId } = each;
    const written = recipe && Array.isArray(recipe.ingredients) && Array.isArray(recipe.steps);
    return [{ ...idea, id, ...(written ? { recipe } : {}), ...(typeof savedId === 'string' ? { savedId } : {}) }];
  });
  const ideas = usable(list);
  const earlier = usable(before).filter((each) => each.recipe);
  return request && (ideas.length || earlier.length) ? { asked: request, list: ideas, rounds: ideas.length ? Number(rounds) || 1 : 0, ...(earlier.length ? { before: earlier } : {}) } : null;
}

/** What was stored, as far as it can be used, and only while it is no older than a day. */
export function sessionFrom(value: unknown, now: number): { session: Session; at: number } {
  const { at, session } = (value ?? {}) as { at?: unknown; session?: Partial<Session> };
  if (typeof at !== 'number' || now - at > lasts || !session) return { session: freshSession, at: now };
  const things = Array.isArray(session.things) ? session.things.filter(isThing) : [];
  return {
    at,
    session: {
      // Nothing chosen: there is nothing to go on with
      step: things.length && steps.includes(session.step as Step) ? (session.step as Step) : 'home',
      things,
      // Kept before it was told apart: all of it was said to be at home
      home: Array.isArray(session.home) ? session.home.filter((each) => typeof each === 'string') : things.map(thingKey),
      flavour: flavours.some((each) => each.key === session.flavour) ? (session.flavour as FlavourKey) : null,
      ideas: ideasKept(session.ideas),
    },
  };
}

let current: { session: Session; at: number } | null = null;
let missing: string[] | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((listener) => listener());
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

const now = () => (current ??= sessionFrom(read(sessionKey), Date.now()));

export function changeSession(change: Partial<Session>) {
  current = { session: { ...now().session, ...change }, at: Date.now() };
  store(sessionKey, current);
  emit();
}

// Only has to tell the ideas of a day on one device apart
const newId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;

const mostBefore = 6;

export const ideaIn = ({ list, before = [] }: IdeasOfDay, id: string): KeptIdea | undefined => [...list, ...before].find((each) => each.id === id);

/** More ideas for the dish they were asked for, or the first ones. */
export function keepIdeas(asked: IdeasRequest, found: Idea[]) {
  const before = now().session.ideas;
  const same = before && ideasKey(before.asked) === ideasKey(asked) ? before : null;
  const list = [...(same?.list ?? []), ...found.map((idea) => ({ ...idea, id: newId() }))];
  const earlier = [...(same ? [] : (before?.list ?? []).filter((idea) => idea.recipe)), ...(before?.before ?? [])].slice(0, mostBefore);
  changeSession({ ideas: { asked: { ...asked, seen: [] }, list, rounds: (same?.rounds ?? 0) + 1, ...(earlier.length ? { before: earlier } : {}) } });
}

/** Shows the next of the ideas that are there. */
export function showMoreIdeas() {
  const { ideas } = now().session;
  if (ideas) changeSession({ ideas: { ...ideas, rounds: ideas.rounds + 1 } });
}

/** An idea that is kept, with what it was asked for. */
export function ideaKept(id: string): { idea: KeptIdea; asked: IdeasRequest } | null {
  const { ideas } = now().session;
  const idea = ideas && ideaIn(ideas, id);
  return ideas && idea ? { idea, asked: ideas.asked } : null;
}

/** Its recipe was written or saved. Nothing if it is gone. */
export function changeIdea(id: string, change: Partial<Pick<KeptIdea, 'recipe' | 'savedId'>>) {
  const { ideas } = now().session;
  if (!ideas || !ideaIn(ideas, id)) return;
  const changed = (each: KeptIdea) => (each.id === id ? { ...each, ...change } : each);
  changeSession({ ideas: { ...ideas, list: ideas.list.map(changed), ...(ideas.before ? { before: ideas.before.map(changed) } : {}) } });
}

/** Everything chosen is gone, but for the recipes that were written: one may still be on the stove. */
export function startedOver({ ideas }: Session): Session {
  if (!ideas) return freshSession;
  const before = [...ideas.list.filter((idea) => idea.recipe), ...(ideas.before ?? [])].slice(0, mostBefore);
  return { ...freshSession, ideas: before.length ? { asked: ideas.asked, list: [], rounds: 0, before } : null };
}

// Whether an idea's page was in front since Just cook was
let ideaOpened = false;
export const openedIdea = () => {
  ideaOpened = true;
};

/**
 * As the page comes in front, and not back from one of its ideas: once a dish was saved it is done, and the next visit
 * starts afresh.
 */
export function startAfterSaved() {
  const back = ideaOpened;
  ideaOpened = false;
  const { session } = now();
  if (!back && session.ideas?.list.some((idea) => idea.savedId)) changeSession(startedOver(session));
}

/** As the page comes in front: what was left there more than a day ago is gone. */
export function freshenSession() {
  const next = sessionFrom(now(), Date.now());
  if (next.session === freshSession && now().session !== freshSession) {
    current = next;
    store(sessionKey, current);
    emit();
  }
}

export const useSession = (): Session => useSyncExternalStore(subscribe, () => now().session, () => freshSession);

type Choices = Pick<Session, 'things' | 'home'>;
const other = (key: string) => (thing: Thing) => thingKey(thing) !== key;

/** What the person said is at home (step 1), without what the dish got later or lost again. */
export const atHome = ({ things, home }: Choices): Thing[] => things.filter((thing) => home.includes(thingKey(thing)));

/** With a thing that is at home, whether the dish has it already or not. */
export function hasAtHome({ things, home }: Choices, thing: Thing): Choices {
  const key = thingKey(thing);
  return { things: things.every(other(key)) ? [...things, thing] : things, home: home.includes(key) ? home : [...home, key] };
}

/** Step 1: said to be at home, or not any more. */
export function toggledAtHome(choices: Choices, thing: Thing): Choices {
  const key = thingKey(thing);
  if (atHome(choices).every(other(key))) return hasAtHome(choices, thing);
  return { things: choices.things.filter(other(key)), home: choices.home.filter((each) => each !== key) };
}

/** Step 2: into the dish or out of it. Out of the dish, it isn't named in step 1 either. */
export function toggledInDish({ things, home }: Choices, thing: Thing): Choices {
  const key = thingKey(thing);
  return { things: things.every(other(key)) ? [...things, thing] : things.filter(other(key)), home };
}

const missingJars = () => {
  if (!missing) {
    const kept = read(jarsKey);
    missing = Array.isArray(kept) ? kept.filter((each): each is string => typeof each === 'string') : [];
  }
  return missing;
};
const none: string[] = [];

/** The jars someone said they don't have (ids of `flavours.ts`). */
export const useMissingJars = (): string[] => useSyncExternalStore(subscribe, missingJars, () => none);

export function toggleJar(id: string) {
  const before = missingJars();
  missing = before.includes(id) ? before.filter((each) => each !== id) : [...before, id];
  store(jarsKey, missing);
  emit();
}

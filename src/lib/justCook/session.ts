// What is chosen in Just cook, kept on this device so nothing is lost when the phone closes the app. A day without use
// and it starts afresh. The jars someone doesn't have are kept for good: the cupboard is the same tomorrow.
import { useSyncExternalStore } from 'react';

import { thingKey, type Thing } from './dish';
import { flavours, type FlavourKey } from './flavours';
import { ideasIn, type Idea } from './ideas';

export const steps = ['home', 'dish', 'flavour', 'ideas'] as const;
export type Step = (typeof steps)[number];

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
  /** The ideas for a dish (`ideasKey`), and how often they were asked for. */
  ideas: { key: string; list: Idea[]; rounds: number } | null;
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
  const { key, list, rounds } = (value ?? {}) as { key?: unknown; list?: unknown; rounds?: unknown };
  const ideas = ideasIn(list);
  return typeof key === 'string' && ideas.length ? { key, list: ideas, rounds: Number(rounds) || 1 } : null;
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

/** More ideas for the dish they were asked for (`ideasKey`), or the first ones. */
export function keepIdeas(key: string, found: Idea[]) {
  const before = now().session.ideas;
  const same = before?.key === key ? before : null;
  changeSession({ ideas: { key, list: [...(same?.list ?? []), ...found], rounds: (same?.rounds ?? 0) + 1 } });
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

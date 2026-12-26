// The conversation of Just cook, kept on this device so nothing is lost when the phone closes the app. A day without use
// and it starts afresh. The spices someone doesn't have, and the ideas they were shown, are kept beyond that.
import { useSyncExternalStore } from 'react';

import { cardIn, ideasIn, knownIn, mostSeen, nothingKnown, stages, type Chat, type ChatAnswer, type KeptIdea, type Known, type Message } from './chat';

/**
 * `before`: ideas of an earlier conversation whose recipe was written. The page shows them no more, but one may still be
 * on the stove, with a timer that leads back to it.
 */
export type Session = { chat: Chat; before: KeptIdea[] };

const sessionKey = 'justCook.session';
const missingKey = 'justCook.missingJars';
const seenKey = 'justCook.seenIdeas';
const lasts = 24 * 60 * 60 * 1000;
const mostBefore = 6;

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
const texts = (value: unknown) => (Array.isArray(value) ? value.filter((each): each is string => typeof each === 'string') : []);

export const freshChat = (seed: number, missing: string[] = []): Chat => ({ seed, messages: [], known: { ...nothingKnown, missing }, stage: 'home', answers: [], talked: false });

function keptIdeas(value: unknown): KeptIdea[] {
  return (Array.isArray(value) ? value : []).flatMap((each: Partial<KeptIdea> | null): KeptIdea[] => {
    const [idea] = ideasIn([each]);
    if (!idea || typeof each?.id !== 'string') return [];
    const { id, recipe, savedId } = each;
    const written = recipe && Array.isArray(recipe.ingredients) && Array.isArray(recipe.steps);
    return [{ ...idea, id, about: knownIn(each.about), ...(written ? { recipe } : {}), ...(typeof savedId === 'string' ? { savedId } : {}) }];
  });
}

function chatFrom(value: unknown): Chat | null {
  const { seed, messages, known, stage, answers, talked } = (value ?? {}) as Partial<Record<keyof Chat, unknown>>;
  const open = stages.find((each) => each === stage);
  if (typeof seed !== 'number' || !Array.isArray(messages) || !open) return null;
  return {
    seed,
    messages: messages.flatMap((each: Partial<Message> | null): Message[] => {
      if (typeof each?.id !== 'string' || typeof each.text !== 'string' || (each.from !== 'me' && each.from !== 'app')) return [];
      const card = cardIn(each.card);
      const ideas = keptIdeas(each.ideas);
      return [{ id: each.id, from: each.from, text: each.text, ...(card ? { card } : {}), ...(ideas.length ? { ideas } : {}) }];
    }),
    known: knownIn(known),
    stage: open,
    answers: texts(answers),
    talked: talked === true,
  };
}

/** What was stored, as far as it can be used, and only while it is no older than a day. Null when there is nothing. */
export function sessionFrom(value: unknown, now: number): { session: Session; at: number } | null {
  const { at, session } = (value ?? {}) as { at?: unknown; session?: Partial<Session> };
  if (typeof at !== 'number' || now - at > lasts) return null;
  const chat = chatFrom(session?.chat);
  return chat && { at, session: { chat, before: keptIdeas(session?.before).filter((each) => each.recipe) } };
}

/** Kept as ids of a table there used to be ("blackPepper"): the words they stand for. */
const jarName = (id: string) => id.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase();
const missingSpices = () => texts(read(missingKey)).map(jarName);

let current: { session: Session; at: number } | null = null;
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};
const fresh = () => ({ session: { chat: freshChat(Math.floor(Date.now() / lasts), missingSpices()), before: [] }, at: Date.now() });
const now = () => (current ??= sessionFrom(read(sessionKey), Date.now()) ?? fresh());

export const sessionNow = (): Session => now().session;

export function changeSession(change: Partial<Session>) {
  current = { session: { ...now().session, ...change }, at: Date.now() };
  store(sessionKey, current);
  listeners.forEach((listener) => listener());
}
const changeChat = (change: Partial<Chat>) => changeSession({ chat: { ...now().session.chat, ...change } });

// Only has to tell the messages and ideas of a day on one device apart
const newId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;

/** The person says something: by a tap, with what it means (`known`), or in words. */
export function addMine(text: string, known?: Partial<Known>) {
  const { chat } = now().session;
  changeChat({ messages: [...chat.messages, { id: newId(), from: 'me', text }], known: { ...chat.known, ...known } });
}

/** RecipeBuddy answers. */
export function addAnswer({ say, next, known, card, answers, ideas }: ChatAnswer) {
  const { chat } = now().session;
  const kept = ideas?.map((idea) => ({ ...idea, id: newId(), about: known }));
  if (known.missing.join() !== chat.known.missing.join()) store(missingKey, known.missing);
  if (ideas) store(seenKey, [...seenIdeas(), ...ideas.map(({ title }) => title)].slice(-mostSeen));
  changeChat({
    messages: [...chat.messages, { id: newId(), from: 'app', text: say, ...(card ? { card } : {}), ...(kept ? { ideas: kept } : {}) }],
    known,
    // Only talked: the question before it is still the open one
    stage: next === 'talk' ? chat.stage : next,
    answers,
    talked: next === 'talk',
  });
}

/** The titles shown last on this device, whatever the conversation. */
export const seenIdeas = (): string[] => texts(read(seenKey)).slice(-mostSeen);

export const ideasOf = ({ chat, before }: Session): KeptIdea[] => [...chat.messages.flatMap(({ ideas }) => ideas ?? []), ...before];
export const ideaIn = (session: Session, id: string): KeptIdea | undefined => ideasOf(session).find((each) => each.id === id);
/** An idea that is kept. */
export const ideaKept = (id: string): KeptIdea | null => ideaIn(now().session, id) ?? null;

/** Its recipe was written or saved. Nothing if it is gone. */
export function changeIdea(id: string, change: Partial<Pick<KeptIdea, 'recipe' | 'savedId'>>) {
  const { session } = now();
  if (!ideaIn(session, id)) return;
  const changed = (each: KeptIdea) => (each.id === id ? { ...each, ...change } : each);
  const messages = session.chat.messages.map((each) => (each.ideas ? { ...each, ideas: each.ideas.map(changed) } : each));
  changeSession({ chat: { ...session.chat, messages }, before: session.before.map(changed) });
}

/** A new conversation. The recipes that were written stay: one may still be on the stove. */
export function startedOver(session: Session): Session {
  return { chat: freshChat(session.chat.seed + 1, session.chat.known.missing), before: ideasOf(session).filter((idea) => idea.recipe).slice(0, mostBefore) };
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
  if (!back && ideasOf({ ...session, before: [] }).some((idea) => idea.savedId)) changeSession(startedOver(session));
}

/** As the page comes in front: what was said there more than a day ago is gone. */
export function freshenSession() {
  if (Date.now() - now().at <= lasts || !now().session.chat.messages.length) return;
  changeSession({ chat: freshChat(now().session.chat.seed + 1, now().session.chat.known.missing), before: [] });
}

export const useSession = (): Session => useSyncExternalStore(subscribe, sessionNow, sessionNow);

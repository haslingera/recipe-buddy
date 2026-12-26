// Asking for RecipeBuddy's next answer in Just cook. Nothing about the person goes along but what they said and what
// they eat.
import { useEffect, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';

import { sessionHeaders } from '../account';
import type { FoodPreferences } from '../diet/diet';

import { answerIn, eatsOf, turnsOf, type ChatAnswer, type ChatRequest } from './chat';
import { addAnswer, seenIdeas, sessionNow } from './session';

/** `limit`: this person's for the day; `busy`: the model's own, for everyone. */
export type ChatProblem = 'limit' | 'busy' | 'failed';
/** `ideasNow`: they were asked for, so the page shows where they will stand. */
export type ChatState = { asking: boolean; ideasNow: boolean; problem: ChatProblem | null };
type Round = ChatState & { /** The conversation it belongs to. */ seed?: number; stop?: AbortController; /** When it was turned down. */ at?: string };

export const quiet: ChatState = { asking: false, ideasNow: false, problem: null };
const today = () => new Date().toISOString().slice(0, 10);

// Outside the page: a question goes on when someone leaves, and only the last one's answer counts
let round: Round = quiet;
const listeners = new Set<() => void>();
const setRound = (next: Round) => {
  round = next;
  listeners.forEach((listener) => listener());
};
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

async function post(request: ChatRequest, stop: AbortController): Promise<ChatAnswer | ChatProblem> {
  // Longer than the server gives the model
  const timer = setTimeout(() => stop.abort(), 45_000);
  try {
    const response = await fetch('/cook-chat', {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...(await sessionHeaders()) },
      body: JSON.stringify(request),
      signal: stop.signal,
    });
    const body = (await response.json()) as { answer?: unknown; error?: string; reason?: string };
    const answer = response.ok ? answerIn(body.answer, request) : null;
    if (answer) return answer;
    if (body.error === 'limit' || body.error === 'busy') return body.error;
    console.warn(`No answer: ${body.error ?? response.status}${body.reason ? ` (${body.reason})` : ''}`);
  } catch {
    // No connection, too slow, or not the server's own answer
  } finally {
    clearTimeout(timer);
  }
  return 'failed';
}

/** Asks for an answer to the conversation as it is now. One still on its way is dropped: this one covers it. */
export async function ask(language: 'de' | 'en', preferences: FoodPreferences, ideasNow: boolean) {
  round.stop?.abort();
  const stop = new AbortController();
  const { chat } = sessionNow();
  const { seed } = chat;
  setRound({ asking: true, ideasNow, problem: null, seed, stop });
  // One that is there may come back changed, when they ask for that; asked for others, it may not
  const here = new Set(ideasNow ? [] : chat.messages.flatMap(({ ideas }) => ideas?.map(({ title }) => title) ?? []));
  const seen = seenIdeas().filter((title) => !here.has(title));
  const answer = await post({ ...eatsOf(preferences), language, turns: turnsOf(chat.messages), known: chat.known, stage: chat.stage, ideasNow, seen }, stop);
  // Something was said since, or it was started over
  if (round.stop !== stop) return;
  if (typeof answer === 'string') return setRound({ asking: false, ideasNow, problem: answer, seed, at: today() });
  // Another conversation began by itself meanwhile (a day later, or after a dish was saved)
  if (sessionNow().chat.seed !== seed) return setRound(quiet);
  addAnswer(answer);
  setRound(quiet);
}

/** Drops the question on its way and what went wrong, as the conversation starts over. The day's limit stays reached. */
export function stopAsking() {
  round.stop?.abort();
  setRound(round.problem === 'limit' ? { ...round, ideasNow: false, stop: undefined } : quiet);
}

/** What is going on. A message nobody answered (the app was closed meanwhile) counts as failed, to be tried again. */
export function useChatState(seed: number, unanswered: boolean): ChatState {
  const last = useSyncExternalStore(subscribe, () => round, (): Round => quiet);
  // What went on in the conversation before is no matter of this one, but the limit is
  const { asking, ideasNow, problem } = last.seed === seed || last.problem === 'limit' ? last : quiet;
  return { asking, ideasNow, problem: problem ?? (unanswered && !asking ? 'failed' : null) };
}

/** The day's limit is over the next day: as the page or the app comes in front, it can be tried again. */
export function useNewDay(focused: boolean) {
  useEffect(() => {
    if (!focused) return;
    const check = () => {
      if (round.problem === 'limit' && round.at !== today()) setRound(quiet);
    };
    check();
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active') check();
    });
    return () => appState.remove();
  }, [focused]);
}

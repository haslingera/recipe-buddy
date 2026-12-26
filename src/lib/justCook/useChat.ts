// Asking for RecipeBuddy's next answer in Just cook. Nothing about the person goes along but what they said and what
// they eat.
import { useEffect, useSyncExternalStore } from 'react';

import { sessionHeaders } from '../account';
import type { FoodPreferences } from '../diet/diet';

import { answerIn, eatsOf, turnsOf, type ChatAnswer, type ChatRequest } from './chat';
import { addAnswer, seenIdeas, sessionNow } from './session';

/** `limit`: this person's for the day; `busy`: the model's own, for everyone. */
export type ChatProblem = 'limit' | 'busy' | 'failed';
/** `ideasNow`: they were asked for, so the page shows where they will stand. */
export type ChatState = { asking: boolean; ideasNow: boolean; problem: ChatProblem | null };
type Round = ChatState & { stop?: AbortController; /** When it was turned down. */ at?: string };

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
  setRound({ asking: true, ideasNow, problem: null, stop });
  const { chat } = sessionNow();
  const answer = await post({ ...eatsOf(preferences), language, turns: turnsOf(chat.messages), known: chat.known, stage: chat.stage, ideasNow, seen: seenIdeas() }, stop);
  // Something was said since, or it was started over
  if (round.stop !== stop) return;
  if (typeof answer === 'string') return setRound({ asking: false, ideasNow, problem: answer, at: today() });
  addAnswer(answer);
  setRound(quiet);
}

/** Drops the question on its way and what went wrong, as the conversation starts over. */
export function stopAsking() {
  round.stop?.abort();
  setRound(quiet);
}

/** What is going on. A message nobody answered (the app was closed meanwhile) counts as failed, to be tried again. */
export function useChatState(unanswered: boolean): ChatState {
  const { asking, ideasNow, problem } = useSyncExternalStore(subscribe, () => round, () => quiet);
  return { asking, ideasNow, problem: problem ?? (unanswered && !asking ? 'failed' : null) };
}

/** The day's limit is over the next day: as the page comes in front, it can be tried again. */
export function useNewDay(focused: boolean) {
  useEffect(() => {
    if (focused && round.problem === 'limit' && round.at !== today()) setRound({ ...round, problem: null });
  }, [focused]);
}

// The ideas for the dish that was built (step 4). They are kept with the choices for a day, so going back and changing
// nothing shows the same ones; another dish, flavour or language asks anew. Nothing about the person goes along but what
// they eat.
import { useCallback, useEffect, useSyncExternalStore } from 'react';

import { sessionHeaders } from '../account';

import { ideasIn, ideasKey, mostIdeas, type Idea, type IdeasRequest, type KeptIdea } from './ideas';
import { keepIdeas, useSession } from './session';

export type IdeasProblem = 'limit' | 'failed';
export type IdeasState = { list: KeptIdea[]; asking: boolean; problem: IdeasProblem | null; /** Whether more can be asked for. */ more: boolean };

// The question on its way, outside the page: it goes on when someone leaves the step, and is never asked twice
type Round = { key: string; asking: boolean; problem: IdeasProblem | null };
let round: Round | null = null;
const listeners = new Set<() => void>();
const setRound = (next: Round | null) => {
  round = next;
  listeners.forEach((listener) => listener());
};
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

const forgetProblem = () => {
  if (round && !round.asking) setRound(null);
};

async function post(request: IdeasRequest): Promise<Idea[] | IdeasProblem> {
  // Longer than the server gives the model
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), 45_000);
  try {
    const response = await fetch('/dish-ideas', {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...(await sessionHeaders()) },
      body: JSON.stringify(request),
      signal: stop.signal,
    });
    const body = (await response.json()) as { ideas?: unknown; error?: string; reason?: string };
    const ideas = response.ok ? ideasIn(body.ideas, request.seen) : [];
    if (ideas.length) return ideas;
    if (body.error === 'limit') return 'limit';
    console.warn(`No ideas: ${body.error ?? response.status}${body.reason ? ` (${body.reason})` : ''}`);
  } catch {
    // No connection, too slow, or not the server's own answer
  } finally {
    clearTimeout(timer);
  }
  return 'failed';
}

async function ask(request: IdeasRequest) {
  const key = ideasKey(request);
  if (round?.key === key && round.asking) return;
  setRound({ key, asking: true, problem: null });
  const found = await post(request);
  // Another dish has been asked about since: its ideas are the ones that count
  if (round?.key !== key) return;
  if (typeof found === 'string') return setRound({ key, asking: false, problem: found });
  keepIdeas(request, found);
  setRound(null);
}

const noIdeas: KeptIdea[] = [];

/** The ideas for `request`, asked for once `on` (the step is open, and the page in front). `made` are made-up ones (the screen atlas), and nothing is asked. */
export function useIdeas(request: IdeasRequest, on: boolean, made?: IdeasState): IdeasState & { ask: () => void } {
  const key = ideasKey(request);
  const { ideas } = useSession();
  const kept = ideas && ideasKey(ideas.asked) === key ? ideas : null;
  const current = useSyncExternalStore(subscribe, () => round, () => null);
  const now = current?.key === key ? current : null;
  const list = kept?.list ?? noIdeas;
  const needed = on && !made && !list.length && !now;
  useEffect(() => {
    if (needed) void ask({ ...request, seen: [] });
    // Once per question; `request` is new on every render
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [needed, key]);
  // Coming back to the step tries again by itself, also when it failed while the step was closed
  useEffect(() => {
    if (!on) return;
    forgetProblem();
    return forgetProblem;
  }, [on]);
  const next = useCallback(() => {
    if (!made) void ask({ ...request, seen: list.map(({ title }) => title) });
  }, [made, request, list]);
  if (made) return { ...made, ask: next };
  return { list, asking: needed || Boolean(now?.asking), problem: now?.problem ?? null, more: (kept?.rounds ?? 0) < 2 && list.length < mostIdeas, ask: next };
}

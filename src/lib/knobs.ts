// Knobs: what a screen (or a component of the kit) can be switched to while the app runs, for trying every state and
// variant of it on the page itself. Each knob has options (a recipe page's nutrition: none, being worked out, from the
// website …); left alone it is "real", what the data and the person bring about. They are defined with the screens in
// src/lib/atlas/screens.ts (and for components below), switched from the dev panel (src/app/dev/inspect.tsx)
// in any tab, and set by the screen atlas for its states, which are named sets of knobs. Only where the developer tools
// show; elsewhere every knob is real.
import { useFocusEffect, useNavigation } from 'expo-router';
import { useCallback, useState, useSyncExternalStore } from 'react';

import { showDevTools } from '@/lib/devTools';

/**
 * A knob: its key (its name under `knobs.names`), its options (named under `knobs.options`) and, on a screen with many,
 * the group the dev panel lists it under (named under `knobs.groups`).
 */
export type Knob = { key: string; options: string[]; group?: string };

/** Switched knobs by `<owner>.<knob>`, the owner being a screen's key or a component's. */
export type KnobValues = Record<string, string>;

/** The kit's components with knobs of their own, shown in the dev panel while one is on the page in front. */
export const componentKnobs: Record<string, Knob[]> = {
  recipeForm: [
    { key: 'sheet', options: ['unsaved', 'copiedPicture'] },
    { key: 'cover', options: ['replaced'] },
    { key: 'scroll', options: ['scrolled'] },
    { key: 'viewer', options: ['viewing'] },
  ],
  recipeRow: [
    { key: 'photo', options: ['show', 'hide'] },
    { key: 'time', options: ['show', 'hide', 'long'] },
    { key: 'source', options: ['show', 'hide'] },
    { key: 'rating', options: ['show', 'hide'] },
    { key: 'unchecked', options: ['show', 'hide'] },
    { key: 'title', options: ['long'] },
  ],
};

let values: KnobValues = {};
const real: Readonly<Record<string, string | undefined>> = {};
const listeners = new Set<() => void>();
// The owners on the page in front, in the order they came (the last screen is the one shown)
let shown: string[] = [];

function emit() {
  listeners.forEach((listener) => listener());
}

export const knobs = {
  get: (): KnobValues => values,
  set(key: string, value: string | undefined) {
    const next = { ...values };
    if (value === undefined) delete next[key];
    else next[key] = value;
    values = next;
    emit();
  },
  setAll(next: KnobValues) {
    values = next;
    emit();
  },
  /** Every knob of an owner back to real. */
  reset(owner: string) {
    values = Object.fromEntries(Object.entries(values).filter(([key]) => !key.startsWith(`${owner}.`)));
    emit();
  },
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
  shown: () => shown,
};

/**
 * The knobs of a screen or component as switched now, by knob (missing while real), and it counts as shown while it is
 * on the page in front: the pages under it (the stack, other tabs) stay mounted, so they answer real and aren't offered.
 * Whether it is in front is asked, not followed with `useIsFocused`: every page and every recipe row has this, and they
 * would all render whenever the tab changes.
 */
export const useKnobs: (owner: string) => KnobsNow = showDevTools ? useSwitchedKnobs : () => real;

type KnobsNow = Readonly<Record<string, string | undefined>>;

function useSwitchedKnobs(owner: string): KnobsNow {
  const navigation = useNavigation();
  useFocusEffect(
    useCallback(() => {
      shown = [...shown, owner];
      emit();
      return () => {
        const at = shown.lastIndexOf(owner);
        shown = shown.filter((_, index) => index !== at);
        emit();
      };
    }, [owner]),
  );
  const subscribe = useCallback(
    (listener: () => void) => {
      const stops = [knobs.subscribe(listener), navigation.addListener('focus', listener), navigation.addListener('blur', listener)];
      return () => stops.forEach((stop) => stop());
    },
    [navigation],
  );
  return useSyncExternalStore(
    subscribe,
    () => (navigation.isFocused() ? switchedOf(owner) : real),
    () => real,
  );
}

// An owner's switched knobs, the same object until one is switched
let cached: { of: KnobValues; byOwner: Map<string, KnobsNow> } = { of: values, byOwner: new Map() };
function switchedOf(owner: string): KnobsNow {
  if (cached.of !== values) cached = { of: values, byOwner: new Map() };
  const known = cached.byOwner.get(owner);
  if (known) return known;
  const prefix = `${owner}.`;
  const switched = Object.entries(values).filter(([key]) => key.startsWith(prefix));
  const now = switched.length ? Object.fromEntries(switched.map(([key, value]) => [key.slice(prefix.length), value])) : real;
  cached.byOwner.set(owner, now);
  return now;
}

/**
 * Does `apply` whenever a knob is switched (also when the page opens with it switched, and when it goes back to real,
 * with `undefined`), for knobs that bring something about (a sheet opening, cooking mode on) rather than show
 * something: in between, the page is the person's to use as usual. Runs during render, as React advises for state that
 * follows a value, so `apply` may only set the component's own state.
 */
export function useOnKnob(value: string | undefined, apply: (value: string | undefined) => void) {
  const [seen, setSeen] = useState<string | undefined>(undefined);
  if (value !== seen) {
    setSeen(value);
    apply(value);
  }
}

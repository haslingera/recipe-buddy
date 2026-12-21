// What the app inside the dev panel's frame (/dev/inspect) offers the panel beside it: its knobs (src/lib/knobs.ts),
// reduced motion, the language and the page it shows. Both are this app on the same origin, so the panel calls these
// directly on the frame's window (`recipeBuddyDev`). Installed by `DevBridge` (src/components/dev), web only.
import type { LanguagePreference } from '@/i18n';
import type { KnobValues } from '@/lib/knobs';

type Store<T> = { get: () => T; subscribe: (listener: () => void) => () => void };

export type DevHandle = {
  knobs: Store<KnobValues> & {
    set: (key: string, value: string | undefined) => void;
    setAll: (values: KnobValues) => void;
    reset: (owner: string) => void;
    /** The screens and components on the page in front, by key. */
    shown: Store<string[]>;
  };
  motion: Store<boolean> & { set: (value: boolean) => void };
  language: Store<LanguagePreference> & { set: (value: LanguagePreference) => void };
  /** The page the frame shows, with its query. */
  path: Store<string>;
};

/** The name on the frame's window. */
export const devHandleName = 'recipeBuddyDev';

/** A value with listeners, for what the bridge passes on. */
export function devValue<T>(initial: T): Store<T> & { put: (value: T) => void } {
  let value = initial;
  const listeners = new Set<() => void>();
  return {
    get: () => value,
    put(next) {
      if (Object.is(next, value)) return;
      value = next;
      listeners.forEach((listener) => listener());
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

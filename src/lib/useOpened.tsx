import { useState, useSyncExternalStore, type ReactNode } from 'react';

/** What is open over a page (which sheet, and for what), kept beside the page's own state. */
export type Opened<T> = {
  get: () => T | null;
  set: (next: T | null) => void;
  subscribe: (listener: () => void) => () => void;
};

/**
 * Which sheet is open, without rendering the page: as state of the page, opening one would render every row of a list
 * (or a whole recipe) again in the very moment the sheet should start to move. Only `WhenOpened` renders.
 */
export function useOpened<T>(): Opened<T> {
  const [opened] = useState<Opened<T>>(() => {
    let current: T | null = null;
    const listeners = new Set<() => void>();
    return {
      get: () => current,
      set: (next) => {
        if (next === current) return;
        current = next;
        listeners.forEach((listener) => listener());
      },
      subscribe: (listener) => {
        listeners.add(listener);
        return () => listeners.delete(listener);
      },
    };
  });
  return opened;
}

/** Shows what is open (`useOpened`): the page's `SheetPresence`s go in here. */
export function WhenOpened<T>({ opened, children }: { opened: Opened<T>; children: (open: T | null) => ReactNode }) {
  return children(useSyncExternalStore(opened.subscribe, opened.get, () => null));
}

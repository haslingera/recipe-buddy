import { useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { BackHandler } from 'react-native';

import { stillThere, toggleOne, toggleShown } from './selection';

/**
 * The selection of one list: null while the list isn't selecting. `existing` is every row there is (not only those a
 * search shows), so rows that went away leave the selection. Leaving the page ends it, and on Android the back button
 * does too. `preview` (the screen atlas) starts it with the first two rows ticked once they are there.
 */
export function useSelection(existing: readonly string[], preview = false) {
  const [raw, setRaw] = useState<Set<string> | null>(null);
  const ready = preview && existing.length > 1;
  const [first, second] = existing;
  // Once, when the rows are there (set while rendering, as React suggests for state that follows other state)
  const [previewed, setPreviewed] = useState(false);
  if (ready && !previewed) {
    setPreviewed(true);
    setRaw(new Set([first, second]));
  }
  const selected = useMemo(() => (raw ? stillThere(raw, existing) : null), [raw, existing]);
  const end = useCallback(() => setRaw(null), []);

  useFocusEffect(
    useCallback(() => {
      if (!raw) return;
      const back = BackHandler.addEventListener('hardwareBackPress', () => {
        setRaw(null);
        return true;
      });
      return () => back.remove();
    }, [raw]),
  );
  // A page left while selecting is back to its list when it is opened again
  useFocusEffect(useCallback(() => end, [end]));

  return {
    selected,
    /** Starts selecting with this row ticked (a long press, or "Select multiple" in its menu). */
    start: useCallback((id: string) => setRaw(new Set([id])), []),
    // Unticking the last one ends it, as there is nothing left to act on ("Select none" keeps it, beside "Select all")
    toggle: useCallback(
      (id: string) =>
        setRaw((current) => {
          if (!current) return current;
          const next = toggleOne(current, id);
          return next.size ? next : null;
        }),
      [],
    ),
    toggleShown: useCallback((shown: readonly string[]) => setRaw((current) => (current ? toggleShown(current, shown) : current)), []),
    end,
  };
}

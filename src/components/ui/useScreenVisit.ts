import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';

/**
 * Counts how often the screen has come back into view. A screen stays mounted under the ones opened on top of it, so
 * hand this to `Appear replay` to have its content come in again on every return. The first focus is the screen
 * opening, which `Appear` already plays on mount; counting it too would restart the fade and show as a flash.
 */
export function useScreenVisit(): number {
  const [visit, setVisit] = useState(0);
  const first = useRef(true);
  useFocusEffect(
    useCallback(() => {
      if (first.current) {
        first.current = false;
        return;
      }
      setVisit((count) => count + 1);
    }, []),
  );
  return visit;
}

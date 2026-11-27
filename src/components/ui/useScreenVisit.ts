import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

/**
 * Counts how often the screen has come into view. A screen stays mounted under the ones opened on top of it, so hand
 * this to `Appear replay` to have its content come in again on every return.
 */
export function useScreenVisit(): number {
  const [visit, setVisit] = useState(0);
  useFocusEffect(useCallback(() => setVisit((count) => count + 1), []));
  return visit;
}

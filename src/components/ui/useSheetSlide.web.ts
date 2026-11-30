import { useCallback, useEffect, useState } from 'react';

import { sheetMotion } from '@/theme';

type Options = { open: boolean; onClosed: () => void; reduce: boolean };

/**
 * The web's version of useSheetSlide: CSS transitions, which the browser runs by itself. React Native's Animated would
 * set the style from JavaScript on every frame, so the browser repaints the large sheet each time and it stutters.
 * The transition properties are React Native Web's own, missing from the React Native types, hence `object`.
 */
export function useSheetSlide({ open, onClosed, reduce }: Options) {
  const [ready, setReady] = useState(false);
  /** How far the header is pulled down right now, or null while nothing is pulling. */
  const [pulled, setPulled] = useState<number | null>(null);

  // Starts only once the content has been drawn, so building it doesn't eat the first frames of the slide
  useEffect(() => {
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => setReady(true));
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    if (open) return;
    const timer = setTimeout(onClosed, reduce ? 0 : sheetMotion.out);
    return () => clearTimeout(timer);
  }, [open, onClosed, reduce]);

  const shown = ready && open;
  const duration = reduce || pulled !== null ? 0 : open ? sheetMotion.in : sheetMotion.out;
  const curve = `cubic-bezier(${(open ? sheetMotion.inCurve : sheetMotion.outCurve).join(', ')})`;
  const transition = (property: string) =>
    ({
      transitionProperty: property,
      transitionDuration: `${duration}ms`,
      transitionTimingFunction: curve,
      // Its own layer: moved and faded as a picture, without painting it again
      willChange: property,
    }) as object;

  const pull = useCallback((distance: number) => setPulled(distance), []);
  const settle = useCallback(() => setPulled(null), []);

  return {
    backdropStyle: [{ opacity: shown || reduce ? (open ? 1 : 0) : 0 }, transition('opacity')],
    panelStyle: [{ transform: shown || (reduce && open) ? `translateY(${pulled ?? 0}px)` : 'translateY(100%)' }, transition('transform')],
    pull,
    settle,
  };
}

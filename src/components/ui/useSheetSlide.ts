import { useCallback, useEffect, useState } from 'react';
import { Animated, Easing, useWindowDimensions } from 'react-native';

import { sheetMotion } from '@/theme';

type Options = {
  /** false slides the sheet out. */
  open: boolean;
  /** Called once it has slid out of view. */
  onClosed: () => void;
  /** Jump straight to the end. */
  reduce: boolean;
};

/**
 * The movement of a tall sheet: up from the bottom, back down, and along with the finger while its header is pulled.
 * iOS and Android run it with the native driver; the web has its own version in useSheetSlide.web.ts.
 */
export function useSheetSlide({ open, onClosed, reduce }: Options) {
  const { height } = useWindowDimensions();
  const [shown] = useState(() => new Animated.Value(reduce ? 1 : 0));
  const [drag] = useState(() => new Animated.Value(0));

  const run = useCallback(
    (value: Animated.Value, toValue: number, duration: number, curve: readonly [number, number, number, number], done?: () => void) => {
      if (reduce) {
        value.setValue(toValue);
        done?.();
        return;
      }
      // `done` only once it has arrived, not when another animation takes over
      Animated.timing(value, { toValue, duration, easing: Easing.bezier(...curve), useNativeDriver: true }).start(
        ({ finished }) => finished && done?.(),
      );
    },
    [reduce],
  );

  useEffect(() => {
    if (open) run(shown, 1, sheetMotion.in, sheetMotion.inCurve);
    else run(shown, 0, sheetMotion.out, sheetMotion.outCurve, onClosed);
  }, [open, onClosed, run, shown]);

  const pull = useCallback((distance: number) => drag.setValue(distance), [drag]);
  const settle = useCallback(() => run(drag, 0, sheetMotion.out, sheetMotion.inCurve), [drag, run]);

  return {
    backdropStyle: { opacity: shown },
    panelStyle: { transform: [{ translateY: Animated.add(shown.interpolate({ inputRange: [0, 1], outputRange: [height, 0] }), drag) }] },
    pull,
    settle,
  };
}

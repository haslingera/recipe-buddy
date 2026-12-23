import { useMemo, useState } from 'react';
import { Easing } from 'react-native';

import { motion } from '@/theme';

import type { CardMotion } from './cardMotion';
import { cardRise, cardSlide } from './cardMotion';
import { Animated } from './animated';

/** The motion of a `QuestionCard` on iOS and Android: run by the native driver. The web has its own (`useCardMotion.web.ts`). */
export function useCardMotion(reduce: boolean): CardMotion {
  const [x] = useState(() => new Animated.Value(0));
  const [y] = useState(() => new Animated.Value(0));
  const [shown] = useState(() => new Animated.Value(1));
  return useMemo(() => {
    const to = (value: Animated.Value, toValue: number, duration: number, easing: (value: number) => number) =>
      Animated.timing(value, { toValue, duration, easing, useNativeDriver: true });
    const stop = () => [x, y, shown].forEach((value) => value.stopAnimation());
    const out = Easing.out(Easing.cubic);
    return {
      style: { opacity: shown, transform: [{ translateX: x }, { translateY: y }] },
      enter: (from) => {
        stop();
        x.setValue(reduce || from === 'below' ? 0 : from === 'left' ? -cardSlide : cardSlide);
        y.setValue(reduce || from !== 'below' ? 0 : cardRise);
        shown.setValue(reduce ? 1 : 0);
        if (!reduce) Animated.parallel([to(x, 0, motion.back, out), to(y, 0, motion.back, out), to(shown, 1, motion.back, out)]).start();
      },
      leave: (side) =>
        reduce
          ? Promise.resolve()
          : new Promise((resolve) => {
              const quad = Easing.in(Easing.quad);
              Animated.parallel([to(x, side === 'left' ? -cardSlide : cardSlide, motion.fast, quad), to(shown, 0, motion.fast, quad)]).start(() => resolve());
            }),
      hide: () => {
        if (!reduce) shown.setValue(0);
      },
    };
  }, [reduce, x, y, shown]);
}

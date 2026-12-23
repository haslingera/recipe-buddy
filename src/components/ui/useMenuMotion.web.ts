import { useState } from 'react';
import { Easing } from 'react-native';

import { motion } from '@/theme';

import { Animated } from './animated';
import { menuMotion } from './menuCard';

const openCurve = Easing.bezier(...menuMotion.openCurve);
const closeCurve = Easing.bezier(...menuMotion.closeCurve);

export const MenuMotionView = Animated.View;

/** The same move as `useMenuMotion.ts`, with the kit's own `Animated`: a browser has one thread for it either way. */
export function useMenuMotion(above: boolean) {
  const [{ full, progress, shown }] = useState(() => ({
    full: new Animated.Value(0),
    progress: new Animated.Value(0),
    shown: new Animated.Value(1),
  }));
  const along = (from: number, to: number) => progress.interpolate({ inputRange: [0, 1], outputRange: [from, to] });

  return {
    cardStyle: { height: Animated.multiply(full, along(menuMotion.startHeight, 1)), opacity: Animated.multiply(progress, shown) },
    // A browser lays the rows out at their own height whatever the card's, so the clip can simply fill it
    clipStyle: { flex: 1 },
    rowsStyle: {
      opacity: along(menuMotion.startRows, 1),
      transform: [{ translateY: along(above ? menuMotion.rowShift : -menuMotion.rowShift, 0) }],
    },
    fold: () => {
      shown.stopAnimation();
      progress.setValue(0);
    },
    setHeight: (height: number) => full.setValue(height),
    unfold: (still: boolean) => {
      shown.setValue(1);
      if (still) progress.setValue(1);
      else Animated.timing(progress, { toValue: 1, duration: menuMotion.openTime, easing: openCurve, useNativeDriver: false }).start();
    },
    fade: (gone: () => void) => {
      Animated.timing(shown, { toValue: 0, duration: motion.quick, easing: closeCurve, useNativeDriver: false }).start(({ finished }) => {
        if (!finished) return;
        progress.setValue(0);
        gone();
      });
    },
  };
}

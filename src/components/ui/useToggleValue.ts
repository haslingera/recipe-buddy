import { useEffect, useState } from 'react';
import { Animated, Easing, Platform } from 'react-native';

import { motion } from '@/theme';

import { useReduceMotion } from './Appear';

/**
 * A value that glides to 1 while `on` and back to 0 otherwise, quickly and without a bounce. It drives sizes and
 * positions, so it runs on the JS thread. It starts at `from` (default: as `on` says), to come in after being mounted.
 * `native` for a value that only moves or fades something, which then runs without the JS thread (smoother
 * while a page is loading). With reduced motion it jumps.
 */
export function useToggleValue(on: boolean, duration: number = motion.dock, from: boolean = on, native = false): Animated.Value {
  const reduce = useReduceMotion();
  const [value] = useState(() => new Animated.Value(from ? 1 : 0));

  useEffect(() => {
    if (reduce) {
      value.setValue(on ? 1 : 0);
      return;
    }
    const animation = Animated.timing(value, {
      toValue: on ? 1 : 0,
      duration,
      // Arriving eases out, leaving eases in and out, so a leaving thing doesn't look hurried
      easing: on ? Easing.out(Easing.cubic) : Easing.inOut(Easing.cubic),
      useNativeDriver: native && Platform.OS !== 'web' ? true : false,
    });
    animation.start();
    return () => animation.stop();
  }, [on, duration, native, reduce, value]);

  return value;
}

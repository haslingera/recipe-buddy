import { useEffect, useState } from 'react';
import { Animated, Easing } from 'react-native';

import { motion } from '@/theme';

import { useReduceMotion } from './Appear';

/**
 * A value that glides to 1 while `on` and back to 0 otherwise, quickly and without a bounce. It drives sizes and
 * positions, so it runs on the JS thread. It starts at `from` (default: as `on` says), to come in after being mounted.
 * With reduced motion it jumps.
 */
export function useToggleValue(on: boolean, duration: number = motion.dock, from: boolean = on): Animated.Value {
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
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    });
    animation.start();
    return () => animation.stop();
  }, [on, duration, reduce, value]);

  return value;
}

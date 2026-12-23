import { useEffect, useRef, useState } from 'react';
import { Easing, Platform } from 'react-native';

import { motion } from '@/theme';

import { useReduceMotionNow } from './Appear';
import { Animated } from './animated';

/**
 * A value that glides to 1 while `on` and back to 0 otherwise, quickly and without a bounce. It drives sizes and
 * positions, so it runs on the JS thread. It starts at `from` (default: as `on` says), to come in after being mounted.
 * `native` for a value that only moves or fades something, which then runs without the JS thread (smoother
 * while a page is loading). With reduced motion it jumps.
 */
export function useToggleValue(on: boolean, duration: number = motion.dock, from: boolean = on, native = false, instant = false): Animated.Value {
  // `instant`: jumps like with reduced motion (the tab bar on a page without layout motion)
  const still = useReduceMotionNow();
  const [value] = useState(() => new Animated.Value(from ? 1 : 0));
  // Where it is going (or is). A timing to where the value already is would still run every frame of its duration, which
  // on the web means a render of every animated view using it: on a page with a row per recipe, one per row and frame
  const target = useRef(from ? 1 : 0);
  const running = useRef<Animated.CompositeAnimation | null>(null);

  useEffect(() => {
    const next = on ? 1 : 0;
    if (target.current === next && !instant) return;
    target.current = next;
    running.current?.stop();
    running.current = null;
    if (instant || still()) {
      value.setValue(next);
      return;
    }
    running.current = Animated.timing(value, {
      toValue: next,
      duration,
      // Arriving eases out, leaving eases in and out, so a leaving thing doesn't look hurried
      easing: on ? Easing.out(Easing.cubic) : Easing.inOut(Easing.cubic),
      useNativeDriver: native && Platform.OS !== 'web' ? true : false,
    });
    running.current.start();
  }, [on, duration, native, instant, still, value]);
  useEffect(() => () => running.current?.stop(), []);

  return value;
}

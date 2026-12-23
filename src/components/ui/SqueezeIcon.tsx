import { useEffect, useImperativeHandle, useMemo, useRef, useState, type ReactNode, type Ref } from 'react';
import { Easing, Platform } from 'react-native';

import { motion } from '@/theme';

import { Animated } from './animated';
import { useReduceMotionNow } from './Appear';

/** How small the icon gets, as a share of its size. */
const squeezedScale = 0.75;

export type Squeeze = { squeeze: () => void; release: () => void };

/**
 * An icon that shrinks while its button is pressed and comes back as it is let go; the button and its fill stay as they
 * are (the ⋯ of a `Menu`; docs/mocks/menu-dots.html). A quick tap still plays all of it: let go early, it comes back once
 * it has got there. Told by its button (`ref`) rather than by a prop, as a quick tap on the web starts and ends the press
 * at once, and a render would only ever see it ended. With reduced motion it stays as it is.
 */
export function SqueezeIcon({ children, ref }: { children: ReactNode; ref: Ref<Squeeze> }) {
  const still = useReduceMotionNow();
  const [scale] = useState(() => new Animated.Value(1));
  // Squeezed at all (not with reduced motion), still getting smaller, and whether it was let go meanwhile
  const squeezed = useRef(false);
  const shrinking = useRef(false);
  const letGo = useRef(false);

  const handle = useMemo<Squeeze>(() => {
    const to = (toValue: number, done?: () => void) =>
      Animated.timing(scale, {
        toValue,
        duration: motion.press,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: Platform.OS !== 'web',
      }).start(({ finished }) => {
        if (finished) done?.();
      });
    return {
      squeeze: () => {
        if (still()) return;
        squeezed.current = true;
        shrinking.current = true;
        letGo.current = false;
        to(squeezedScale, () => {
          shrinking.current = false;
          if (letGo.current) to(1);
        });
      },
      release: () => {
        // Nothing to come back from; an animation to where it already is would run for nothing
        if (!squeezed.current) return;
        squeezed.current = false;
        letGo.current = true;
        if (!shrinking.current) to(1);
      },
    };
  }, [scale, still]);
  useImperativeHandle(ref, () => handle, [handle]);
  useEffect(() => () => scale.stopAnimation(), [scale]);

  return <Animated.View style={{ transform: [{ scale }] }}>{children}</Animated.View>;
}

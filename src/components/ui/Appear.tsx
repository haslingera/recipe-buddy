import { useEffect, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Easing, Platform, type StyleProp, type ViewStyle } from 'react-native';

import { motion } from '@/theme';
import { Animated } from './animated';

/** Whether the person asked their device to reduce motion. Animations then jump to their end state. */
export function useReduceMotion(): boolean {
  const [reduce, setReduce] = useState(() =>
    Platform.OS === 'web' && typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)').matches : false,
  );

  useEffect(() => {
    let active = true;
    AccessibilityInfo.isReduceMotionEnabled().then((value) => active && setReduce(value));
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduce);
    return () => {
      active = false;
      subscription.remove();
    };
  }, []);

  return reduce;
}

type Props = {
  children: ReactNode;
  /** Wait this many milliseconds first, e.g. to let a list's items come in one after the other. */
  delay?: number;
  /** How far the content rises while it fades in. */
  distance?: number;
  duration?: number;
  /** Plays again whenever this changes, e.g. each time a screen comes back into view. The content stays mounted. */
  replay?: number;
  /** Fades back out and moves the same way (after `delay`), from wherever it is: for content folded away before its room closes. */
  leaving?: boolean;
  style?: StyleProp<ViewStyle>;
};

/** Fades its content in and lets it rise a little when it first shows, and again whenever `replay` changes. */
export function Appear({ children, delay = 0, distance = 12, duration = motion.base, replay, leaving = false, style }: Props) {
  const reduce = useReduceMotion();
  const [progress] = useState(() => new Animated.Value(reduce ? 1 : 0));

  // Back to the start first; the effect below, which runs after this one, then plays it
  useEffect(() => {
    if (!reduce) progress.setValue(0);
  }, [replay, reduce, progress]);

  useEffect(() => {
    if (reduce) {
      progress.setValue(leaving ? 0 : 1);
      return;
    }
    const animation = Animated.timing(progress, {
      toValue: leaving ? 0 : 1,
      duration,
      delay,
      easing: leaving ? Easing.in(Easing.cubic) : Easing.out(Easing.cubic),
      useNativeDriver: Platform.OS !== 'web',
    });
    animation.start();
    return () => animation.stop();
  }, [reduce, progress, delay, duration, replay, leaving]);

  return (
    <Animated.View
      style={[
        style,
        { opacity: progress, transform: [{ translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [distance, 0] }) }] },
      ]}
    >
      {children}
    </Animated.View>
  );
}

import { createContext, useContext, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { AccessibilityInfo, Easing, Platform, type StyleProp, type ViewStyle } from 'react-native';

import { motion } from '@/theme';
import { Animated } from './animated';

/**
 * Inside it, motion jumps to its end as with reduced motion: for a part of the app nobody can see, such as a tab while
 * another is shown (its tab's layout sets it), so what changes there on leaving is already in place on coming back.
 */
export const MotionUnseen = createContext(false);

/**
 * Whether animations should jump to their end state: the person asked their device to reduce motion, or nobody can see
 * them (`MotionUnseen`).
 */
/**
 * Layout motion on a page jumps to its end: rooms opening and closing, things coming and going, the page gliding or
 * lifting, the dock moving. What a component does in itself (a check being drawn, a switch sliding) still moves. A page
 * that goes without its own motion provides it (the grocery list).
 */
export const StillLayout = createContext(false);

/** `useReduceMotion`, and also while the page goes without layout motion (`StillLayout`). */
export function useLayoutReduceMotion(): boolean {
  const still = useContext(StillLayout);
  return useReduceMotion() || still;
}

// Reduced motion switched on from the dev panel (src/app/dev/inspect.tsx), whatever the device says
let forcedReduce = false;
const forcedListeners = new Set<() => void>();

/** Makes every animation jump to its end as with reduced motion, or stops doing so (the dev panel's switch). */
export const motionOverride = {
  get: () => forcedReduce,
  set(value: boolean) {
    forcedReduce = value;
    forcedListeners.forEach((listener) => listener());
  },
  subscribe(listener: () => void) {
    forcedListeners.add(listener);
    return () => {
      forcedListeners.delete(listener);
    };
  },
};

export function useReduceMotion(): boolean {
  const unseen = useContext(MotionUnseen);
  const forced = useSyncExternalStore(motionOverride.subscribe, motionOverride.get, () => false);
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

  return reduce || unseen || forced;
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
  const reduce = useLayoutReduceMotion();
  const [progress] = useState(() => new Animated.Value(reduce ? 1 : 0));

  // Back to the start first when `replay` changes; the effect below, which runs after this one, then plays it. Motion
  // coming back (a tab shown again) plays nothing: what is there already stays as it is
  const played = useRef(replay);
  useEffect(() => {
    if (played.current === replay) return;
    played.current = replay;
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

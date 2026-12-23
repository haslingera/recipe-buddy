import { createContext, useCallback, useContext, useEffect, useInsertionEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { AccessibilityInfo, Easing, Platform, type StyleProp, type ViewStyle } from 'react-native';

import { motion } from '@/theme';
import { Animated } from './animated';

/**
 * Inside it, motion jumps to its end as with reduced motion: for a part of the app nobody can see, such as a tab while
 * another is shown (its tab's layout sets it), so what changes there on leaving is already in place on coming back.
 */
const Unseen = createContext(false);
/** The same as `Unseen`, as an object that stays the same: read when a motion starts, it renders nothing as it changes. */
const UnseenNow = createContext<{ current: boolean }>({ current: false });

export function MotionUnseen({ unseen, children }: { unseen: boolean; children: ReactNode }) {
  const now = useRef(unseen);
  // Before any effect of what is inside runs, so a motion that starts in this very update knows
  useInsertionEffect(() => {
    now.current = unseen;
  }, [unseen]);
  return (
    <Unseen.Provider value={unseen}>
      <UnseenNow.Provider value={now}>{children}</UnseenNow.Provider>
    </Unseen.Provider>
  );
}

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

// Reduced motion as the device has it, asked for once for the whole app and followed from then on: every row of a list
// has several components that move, and each asking for itself is a call to the system and back per component
let deviceReduce = Platform.OS === 'web' && typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)').matches : false;
let following = false;
// Reduced motion switched on from the dev panel (src/app/dev/inspect.tsx), whatever the device says
let forcedReduce = false;
const reduceListeners = new Set<() => void>();

function setDeviceReduce(value: boolean) {
  if (value === deviceReduce) return;
  deviceReduce = value;
  reduceListeners.forEach((listener) => listener());
}

function subscribeReduce(listener: () => void) {
  if (!following) {
    following = true;
    AccessibilityInfo.isReduceMotionEnabled().then(setDeviceReduce, () => {});
    AccessibilityInfo.addEventListener('reduceMotionChanged', setDeviceReduce);
  }
  reduceListeners.add(listener);
  return () => {
    reduceListeners.delete(listener);
  };
}

const reducedNow = () => deviceReduce || forcedReduce;

/** Makes every animation jump to its end as with reduced motion, or stops doing so (the dev panel's switch). */
export const motionOverride = {
  get: () => forcedReduce,
  set(value: boolean) {
    forcedReduce = value;
    reduceListeners.forEach((listener) => listener());
  },
  subscribe: subscribeReduce,
};

/**
 * Whether animations should jump to their end state: the person asked their device to reduce motion, or nobody can see
 * them (`MotionUnseen`).
 */
export function useReduceMotion(): boolean {
  const unseen = useContext(Unseen);
  return useSyncExternalStore(subscribeReduce, reducedNow, () => false) || unseen;
}

/**
 * `useReduceMotion` to be asked as a motion starts (in an effect or a gesture) rather than while rendering. For what
 * every row of a list has: with `useReduceMotion` each of them renders again whenever its tab is left or shown, just as
 * the tabs change.
 */
export function useReduceMotionNow(): () => boolean {
  const unseen = useContext(UnseenNow);
  // Followed from here on, though nothing renders as it changes
  useEffect(() => subscribeReduce(nothing), []);
  return useCallback(() => reducedNow() || unseen.current, [unseen]);
}
const nothing = () => {};

type Props = {
  children: ReactNode;
  /** Wait this many milliseconds first, e.g. to let a list's items come in one after the other. */
  delay?: number;
  /** How far the content rises while it fades in. */
  distance?: number;
  duration?: number;
  /** There from the start, without fading in: for content that only comes and goes later (`leaving`). */
  arrived?: boolean;
  /** Plays again whenever this changes, e.g. each time a screen comes back into view. The content stays mounted. */
  replay?: number;
  /** Fades back out and moves the same way (after `delay`), from wherever it is: for content folded away before its room closes. */
  leaving?: boolean;
  style?: StyleProp<ViewStyle>;
};

/** Fades its content in and lets it rise a little when it first shows, and again whenever `replay` changes. */
export function Appear({ children, delay = 0, distance = 12, duration = motion.base, arrived = false, replay, leaving = false, style }: Props) {
  const reduce = useLayoutReduceMotion();
  const [progress] = useState(() => new Animated.Value(reduce || arrived ? 1 : 0));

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

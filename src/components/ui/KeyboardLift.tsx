import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import { floating, motion } from '@/theme';

import { Animated } from './animated';
import { useLayoutReduceMotion } from './Appear';
import { overWindow } from './browserBar';
import { thinKeyboard } from './floating';
import { KeyboardEvents, KeyboardStickyView } from './keyboard';
import { roomCurve } from './Presence';

type Props = {
  /** How far its bottom edge is above the window's without a keyboard: over the tab bar. */
  rest: number;
  /** An on-screen keyboard is up and this belongs on it. */
  on: boolean;
  children: ReactNode;
};

/**
 * What is docked over the tab bar and rides on the on-screen keyboard while one types (`DockedLine`, `AnswerDock`'s
 * steps), `floating.keyboardGap` above it. Put it after the page's content.
 */
export function KeyboardLift(props: Props) {
  if (Platform.OS === 'ios') return <IOSLift {...props} />;
  return (
    <View style={styles.overlay} pointerEvents="box-none">
      {Platform.OS === 'android' ? <AndroidLift {...props} /> : <WebLift {...props} />}
    </View>
  );
}

/**
 * iOS: rides on the keyboard frame by frame, the keyboard gap above it instead of above the tab bar. It keeps riding
 * until the keyboard is all the way down (`on` turns off as it starts to go), so it goes down with it.
 */
function IOSLift({ rest, on, children }: Props) {
  const [riding, setRiding] = useState(on);
  if (on && !riding) setRiding(true);
  useEffect(() => {
    const hidden = KeyboardEvents.addListener('keyboardDidHide', () => setRiding(false));
    return () => hidden.remove();
  }, []);
  return (
    <View style={styles.overlay} pointerEvents="box-none">
      <KeyboardStickyView enabled={riding} offset={{ closed: 0, opened: rest - floating.keyboardGap }} style={{ paddingBottom: rest }}>
        {children}
      </KeyboardStickyView>
    </View>
  );
}

/** Moves its content from `rest` (above the tab bar) to `to` (above the keyboard), over a room's time. */
function useLift(rest: number, to: number | null) {
  const reduce = useLayoutReduceMotion();
  const [lift] = useState(() => new Animated.Value(0));
  const target = to === null ? 0 : to - rest;
  useEffect(() => {
    if (reduce) {
      lift.setValue(target);
      return;
    }
    const glide = Animated.timing(lift, { toValue: target, duration: motion.base, easing: roomCurve, useNativeDriver: Platform.OS !== 'web' });
    glide.start();
    return () => glide.stop();
  }, [target, reduce, lift]);
  return Animated.multiply(lift, -1);
}

/** Android: glides to where the keyboard will end as it starts to move, and back down as it goes. */
function AndroidLift({ rest, on, children }: Props) {
  const [keyboard, setKeyboard] = useState(0);
  useEffect(() => {
    // Where it will end, each time: never a height kept from an earlier keyboard
    const show = KeyboardEvents.addListener('keyboardWillShow', (event) => setKeyboard(event.height));
    const shown = KeyboardEvents.addListener('keyboardDidShow', (event) => setKeyboard(event.height));
    const hide = KeyboardEvents.addListener('keyboardWillHide', () => setKeyboard(0));
    return () => {
      show.remove();
      shown.remove();
      hide.remove();
    };
  }, []);
  const up = on && keyboard >= thinKeyboard;
  const translateY = useLift(rest, up ? keyboard + floating.keyboardGap : null);
  return (
    <Animated.View pointerEvents="box-none" style={{ paddingBottom: rest, transform: [{ translateY }] }}>
      {children}
    </Animated.View>
  );
}

/**
 * Web: a phone's browser either shrinks the whole page for its keyboard (Chrome on Android: nothing is covered, and the
 * window's bottom is the keyboard's top) or only what is visible (iOS Safari: the keyboard covers the page's bottom).
 */
function WebLift({ rest, on, children }: Props) {
  // The line's place is counted from the bottom of the window as tall as it is without a keyboard (`height`); the
  // column itself sits `rest` above the window's bottom (`base` makes up the difference). A browser that shrinks the
  // whole window for its keyboard (Chrome on Android) does it in one jump, after its keys have slid up: the line goes
  // with that jump, to its place on the keyboard (or back above the tab bar), in the same frame, set as the window
  // changes and before React renders. It never glides from where it was then: it would land past its place and drop
  // back, and for a moment the focused line would be outside the window, which the browser answers by scrolling the
  // whole page to it. Only a keyboard that covers the page without shrinking it (iOS Safari) is glided to
  const [base] = useState(() => new Animated.Value(rest));
  const [height] = useState(() => new Animated.Value(rest));
  const restNow = useRef(rest);
  // What the keyboard covers of the page, and how much the window shrank for it (both 0 until it is there: before
  // that the line stays where it is rather than dipping behind the tab bar)
  const [keyboard, setKeyboard] = useState({ covered: 0, shrunk: 0 });
  const shrunkNow = useRef(0);
  // When the window last jumped: what follows from it in the next renders (the keyboard counted as up or down) is set
  // at once too, rather than glided
  const jumpedAt = useRef(-Infinity);
  useLayoutEffect(() => {
    restNow.current = rest;
    base.setValue(rest + shrunkNow.current);
  }, [base, rest]);
  useEffect(() => {
    const viewport = typeof window === 'undefined' ? undefined : window.visualViewport;
    if (!viewport) return;
    let tallest = window.innerHeight;
    const measure = () => {
      // Without a field in focus there is no keyboard: the window is as tall as it is (turned, resized)
      const typing = /^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName ?? '');
      tallest = typing ? Math.max(tallest, window.innerHeight) : window.innerHeight;
      const shrunk = tallest - window.innerHeight;
      const covered = Math.max(0, Math.round(window.innerHeight - viewport.height - viewport.offsetTop));
      if (shrunk !== shrunkNow.current) {
        shrunkNow.current = shrunk;
        jumpedAt.current = performance.now();
        base.setValue(restNow.current + shrunk);
        // Where it will most likely be once React has rendered (a keyboard up for a field: on it); corrected then, at once
        height.stopAnimation();
        height.setValue(shrunk >= thinKeyboard ? covered + shrunk + floating.keyboardGap : restNow.current + shrunk);
      }
      // A browser's own bar coming and going says so in every frame, with nothing new for the keyboard
      setKeyboard((now) => (now.covered === covered && now.shrunk === shrunk ? now : { covered, shrunk }));
    };
    measure();
    viewport.addEventListener('resize', measure);
    viewport.addEventListener('scroll', measure);
    window.addEventListener('resize', measure);
    return () => {
      viewport.removeEventListener('resize', measure);
      viewport.removeEventListener('scroll', measure);
      window.removeEventListener('resize', measure);
    };
  }, [base, height]);
  const up = on && keyboard.covered + keyboard.shrunk >= thinKeyboard;
  const reduce = useLayoutReduceMotion();
  // Where it is meant to be: on the keyboard, or above the tab bar of the window as it is now
  const target = up ? keyboard.covered + keyboard.shrunk + floating.keyboardGap : rest + keyboard.shrunk;
  const wasUp = useRef(up);
  useEffect(() => {
    const moving = up || wasUp.current;
    wasUp.current = up;
    // Away from the keyboard (a window resized while typing with a real one), or just after the window jumped, it is
    // simply there
    if (reduce || !moving || performance.now() - jumpedAt.current < jumpTime) {
      height.stopAnimation();
      height.setValue(target);
      return;
    }
    const glide = Animated.timing(height, { toValue: target, duration: motion.base, easing: roomCurve, useNativeDriver: false });
    glide.start();
    return () => glide.stop();
  }, [target, up, reduce, height]);
  const translateY = Animated.subtract(base, height);
  return (
    <Animated.View pointerEvents="box-none" style={{ paddingBottom: rest, transform: [{ translateY }] }}>
      {children}
    </Animated.View>
  );
}

// How long after the window jumped for a keyboard what follows from it still counts as part of that jump
const jumpTime = 400;

const styles = StyleSheet.create({
  overlay: { ...StyleSheet.absoluteFill, ...overWindow, justifyContent: 'flex-end' },
});

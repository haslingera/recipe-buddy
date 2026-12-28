import { useEffect, useState, type ReactNode } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import { floating } from '@/theme';

import { thinKeyboard, useKeyboardHeight } from './floating';
import { KeyboardEvents, KeyboardStickyView } from './keyboard';
import { fieldFocused } from './keyboardKind';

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

/**
 * Android: at the keyboard's place as it starts to move, and back at its own as it goes, in one step and in the same
 * update as all else that makes room for the keyboard (`useKeyboardHeight`). It never glides there: a glide of its own
 * beside the keyboard's, which the system moves in every frame, was always a little behind or ahead of it.
 */
function AndroidLift({ rest, on, children }: Props) {
  const keyboard = useKeyboardHeight();
  const translateY = on && keyboard ? rest - (keyboard + floating.keyboardGap) : 0;
  return (
    <View pointerEvents="box-none" style={{ paddingBottom: rest, transform: [{ translateY }] }}>
      {children}
    </View>
  );
}

/**
 * Web: a phone's browser either shrinks the whole page for its keyboard (Chrome on Android: nothing is covered, and the
 * window's bottom is the keyboard's top) or only what is visible (iOS Safari: the keyboard covers the page's bottom).
 * Either way the line takes its place in one step. React renders what a window's resize sets before the browser draws, so
 * the line is there in the frame the window has its new size: never outside the window, which the browser would answer by
 * scrolling the page to it.
 */
function WebLift({ rest, on, children }: Props) {
  // What the keyboard covers of the page, and how much the window shrank for it
  const [keyboard, setKeyboard] = useState({ covered: 0, shrunk: 0 });
  useEffect(() => {
    const viewport = typeof window === 'undefined' ? undefined : window.visualViewport;
    if (!viewport) return;
    let tallest = window.innerHeight;
    const measure = () => {
      // Without a field in focus there is no keyboard: the window is as tall as it is (turned, resized)
      tallest = fieldFocused() ? Math.max(tallest, window.innerHeight) : window.innerHeight;
      const shrunk = tallest - window.innerHeight;
      const covered = Math.max(0, Math.round(window.innerHeight - viewport.height - viewport.offsetTop));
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
  }, []);
  const up = on && keyboard.covered + keyboard.shrunk >= thinKeyboard;
  const translateY = up ? rest - (keyboard.covered + floating.keyboardGap) : 0;
  return (
    <View pointerEvents="box-none" style={{ paddingBottom: rest, transform: [{ translateY }] }}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: { ...StyleSheet.absoluteFill, justifyContent: 'flex-end' },
});

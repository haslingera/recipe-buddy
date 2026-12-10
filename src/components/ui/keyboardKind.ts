import { useSyncExternalStore } from 'react';
import { Platform } from 'react-native';

import { useHasTouch } from './interaction';

/**
 * What a person types with: `screen`, a keyboard drawn on the screen (a phone), or `physical`, a real one (a computer,
 * a tablet with a keyboard attached). It decides where suggestions show (chips riding on the on-screen keyboard, or a
 * list under the line being written) and where a list you write in sits (at the bottom, near the thumb, or at the top).
 */
export type KeyboardKind = 'screen' | 'physical';

// A touch device on the web: after a text field gets the focus, a keyboard on the screen takes part of the window within
// about a second. If none does, a real keyboard is attached, and it stays `physical` until one does again
let noScreenKeyboard = false;
const listeners = new Set<() => void>();
const waitForKeyboard = 900;
// How much of the window a keyboard on the screen takes at least
const shrunk = 120;

function watch() {
  if (Platform.OS !== 'web' || typeof window === 'undefined' || !window.visualViewport) return;
  let timer: ReturnType<typeof setTimeout> | undefined;
  // How tall the window is without a keyboard: some browsers shrink the whole page for one, not only what is visible
  let tallest = window.innerHeight;
  const typing = () => {
    const active = document.activeElement as HTMLElement | null;
    return !!active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA' || active.isContentEditable);
  };
  window.addEventListener('resize', () => {
    if (!typing()) tallest = window.innerHeight;
    else tallest = Math.max(tallest, window.innerHeight);
  });
  window.addEventListener('orientationchange', () => {
    tallest = 0;
  });
  // A keyboard on the screen put away (Android's back, the keyboard's own button) leaves the field focused in a browser,
  // so the page would go on as if writing: no tab bar, the chips still up. Once one was seen and it has gone, the field
  // is left too, as in the app
  let keyboardSeen = false;
  window.visualViewport.addEventListener('resize', () => {
    if (!typing()) {
      keyboardSeen = false;
      return;
    }
    const covered = tallest - (window.visualViewport?.height ?? window.innerHeight) >= shrunk;
    if (covered) keyboardSeen = true;
    else if (keyboardSeen) {
      keyboardSeen = false;
      (document.activeElement as HTMLElement | null)?.blur();
    }
  });
  window.addEventListener('focusin', (event) => {
    const target = event.target as HTMLElement | null;
    if (!target || !(target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) return;
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (document.activeElement !== target) return;
      tallest = Math.max(tallest, window.innerHeight);
      const none = tallest - (window.visualViewport?.height ?? window.innerHeight) < shrunk;
      if (none === noScreenKeyboard) return;
      noScreenKeyboard = none;
      listeners.forEach((listener) => listener());
    }, waitForKeyboard);
  });
}
watch();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** See `KeyboardKind`. Always `screen` on iOS and Android. */
export function useKeyboardKind(): KeyboardKind {
  const touch = useHasTouch();
  const none = useSyncExternalStore(
    subscribe,
    () => noScreenKeyboard,
    () => false,
  );
  if (Platform.OS !== 'web') return 'screen';
  return touch && !none ? 'screen' : 'physical';
}

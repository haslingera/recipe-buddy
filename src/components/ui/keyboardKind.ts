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
const waitForKeyboard = 1000;
// How much of the window a keyboard on the screen takes at least
const shrunk = 0.85;

function watch() {
  if (Platform.OS !== 'web' || typeof window === 'undefined' || !window.visualViewport) return;
  let timer: ReturnType<typeof setTimeout> | undefined;
  window.addEventListener('focusin', (event) => {
    const target = event.target as HTMLElement | null;
    if (!target || !(target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) return;
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (document.activeElement !== target) return;
      const none = (window.visualViewport?.height ?? window.innerHeight) > window.innerHeight * shrunk;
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

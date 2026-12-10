import { useSyncExternalStore } from 'react';
import { Platform } from 'react-native';

import { useHasTouch } from './interaction';

/**
 * What a person types with: `screen`, a keyboard drawn on the screen (a phone), or `physical`, a real one (a computer,
 * a tablet with a keyboard attached). It decides where suggestions show (chips riding on the on-screen keyboard, or a
 * list under the line being written) and where a list you write in sits (at the bottom, near the thumb, or at the top).
 */
export type KeyboardKind = 'screen' | 'physical';

// On the web the browser doesn't say which keyboard there is, so it is read from what happens. A keyboard on the screen
// takes part of the window while a field is focused: that means `screen`. Keys a real keyboard sends (letters, Tab,
// arrows; an on-screen keyboard sends its letters as "composition", key code 229) while nothing covers the window
// mean `physical`. A focus alone decides nothing: a field can be focused with no keyboard coming (a page that just
// opened, Android's back putting the keyboard away), and guessing from that switched a phone to the computer layout
let noScreenKeyboard = false;
const listeners = new Set<() => void>();
// Whether a keyboard on the screen is up (web). From a field's focus it counts as up for a while, as the keyboard is on
// its way; once the window was seen covered, it counts as up exactly while it is
let screenKeyboardUp = false;
const upListeners = new Set<() => void>();
const waitForKeyboard = 900;
// How much of the window a keyboard on the screen takes at least
const shrunk = 120;

const typingIn = (element: EventTarget | null | undefined) => {
  const node = element as HTMLElement | null | undefined;
  return !!node && (node.tagName === 'INPUT' || node.tagName === 'TEXTAREA' || !!node.isContentEditable);
};

function setKind(none: boolean) {
  if (none === noScreenKeyboard) return;
  noScreenKeyboard = none;
  listeners.forEach((listener) => listener());
}

function setUp(up: boolean) {
  if (up === screenKeyboardUp) return;
  screenKeyboardUp = up;
  upListeners.forEach((listener) => listener());
}

/** A focused field was removed from the page (a browser says nothing then): the keyboard counts as gone. */
export function recheckScreenKeyboard() {
  if (typeof document !== 'undefined' && !typingIn(document.activeElement)) setUp(false);
}

function watch() {
  if (Platform.OS !== 'web' || typeof window === 'undefined' || !window.visualViewport) return;
  let timer: ReturnType<typeof setTimeout> | undefined;
  // How tall the window is without a keyboard: some browsers shrink the whole page for one, not only what is visible
  let tallest = window.innerHeight;
  const typing = () => typingIn(document.activeElement);
  const covered = () => tallest - (window.visualViewport?.height ?? window.innerHeight) >= shrunk;
  window.addEventListener('resize', () => {
    if (!typing()) tallest = window.innerHeight;
    else tallest = Math.max(tallest, window.innerHeight);
  });
  window.addEventListener('orientationchange', () => {
    tallest = 0;
  });
  // Seen covered since the focus: from then on the window says whether the keyboard is up. Put away (Android's back,
  // the keyboard's own button), it leaves the field focused, as the browser does: the page goes back to reading (the
  // tab bar returns, the chips go) and a tap on the field brings the keyboard back. Nothing takes the focus away here:
  // a field blurred while its keyboard went down was focused again by Chrome, and the keyboard came back by itself
  let seen = false;
  window.visualViewport.addEventListener('resize', () => {
    if (!typing()) {
      seen = false;
      return;
    }
    if (covered()) {
      seen = true;
      setUp(true);
      setKind(false);
    } else if (seen) {
      seen = false;
      setUp(false);
    }
  });
  window.addEventListener('focusin', (event) => {
    if (!typingIn(event.target)) return;
    clearTimeout(timer);
    seen = covered();
    setUp(!noScreenKeyboard || seen);
    // No keyboard came: nothing is covered (a field focused by the page, or a real keyboard)
    timer = setTimeout(() => {
      if (document.activeElement === event.target && !covered()) setUp(false);
    }, waitForKeyboard);
  });
  window.addEventListener('focusout', (event) => {
    if (typingIn(event.relatedTarget)) return;
    clearTimeout(timer);
    seen = false;
    setUp(false);
  });
  window.addEventListener(
    'keydown',
    (event) => {
      if (!typing() || covered() || event.isComposing || event.keyCode === 229) return;
      if (event.key.length === 1 || event.key === 'Tab' || event.key.startsWith('Arrow')) {
        setKind(true);
        setUp(false);
      }
    },
    { capture: true },
  );
}
watch();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function subscribeUp(listener: () => void) {
  upListeners.add(listener);
  return () => {
    upListeners.delete(listener);
  };
}

/** Web: whether a keyboard on the screen is up (see `screenKeyboardUp`). Always false elsewhere; ask the keyboard there. */
export function useScreenKeyboardUp(): boolean {
  return useSyncExternalStore(
    subscribeUp,
    () => screenKeyboardUp,
    () => false,
  );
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

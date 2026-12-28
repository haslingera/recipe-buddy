import { useSyncExternalStore } from 'react';
import { Platform } from 'react-native';

import { useHasTouch } from './interaction';

/**
 * What a person types with: `screen`, a keyboard drawn on the screen (a touch device), or `physical`, a real one (a
 * computer with a mouse). It decides where suggestions show (chips riding on the on-screen keyboard, or a
 * list under the line being written) and where a list you write in sits (at the bottom, near the thumb, or at the top).
 */
export type KeyboardKind = 'screen' | 'physical';

// Whether a keyboard on the screen is up (web): exactly while the window is seen covered with a field focused. Never
// ahead of it: a touch screen with no keyboard coming (a real keyboard attached, a browser's device emulation) would
// otherwise show the chips and send the tab bar away, and take it all back a moment later
let screenKeyboardUp = false;
const upListeners = new Set<() => void>();
// The focus has left the field, but the window is still small for its keyboard: a browser that shrinks the window (Chrome
// on Android) makes it tall again a moment later. Until then the keyboard counts as up, or what comes back as it goes
// (the tab bar) would stand over its keys for that moment
let leaving = false;
let leavingTimer: ReturnType<typeof setTimeout> | undefined;
// A window that stays small after that wasn't small for a keyboard
const longestLeaving = 1000;
// How tall the window is without a keyboard: some browsers shrink the whole page for one, not only what is visible
let tallest = 0;
// How much of the window a keyboard on the screen takes at least
const shrunk = 120;

const typingIn = (element: EventTarget | null | undefined) => {
  const node = element as HTMLElement | null | undefined;
  return !!node && (node.tagName === 'INPUT' || node.tagName === 'TEXTAREA' || !!node.isContentEditable);
};

/** Web: whether a text field has the focus. Always false on iOS and Android. */
export const fieldFocused = () => Platform.OS === 'web' && typeof document !== 'undefined' && typingIn(document.activeElement);

function setUp(up: boolean, goes = false) {
  clearTimeout(leavingTimer);
  if (goes) leavingTimer = setTimeout(() => setUp(false), longestLeaving);
  if (up === screenKeyboardUp && goes === leaving) return;
  screenKeyboardUp = up;
  leaving = goes;
  upListeners.forEach((listener) => listener());
}

/** Web: how much shorter the window is for the keyboard on the screen (0 where the keyboard covers it instead). */
export const windowShrunkBy = () => Math.max(0, tallest - window.innerHeight);

/** The focus is gone: the keyboard with it, once the window is tall again if it was made small. */
function fieldLeft() {
  if (screenKeyboardUp && windowShrunkBy() >= shrunk) setUp(true, true);
  else setUp(false);
}

/** A focused field was removed from the page (a browser says nothing then): the keyboard counts as gone. */
export function recheckScreenKeyboard() {
  if (typeof document !== 'undefined' && !typingIn(document.activeElement)) fieldLeft();
}

function watch() {
  if (Platform.OS !== 'web' || typeof window === 'undefined' || !window.visualViewport) return;
  tallest = window.innerHeight;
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
      if (!covered()) setUp(false);
      return;
    }
    if (covered()) {
      seen = true;
      setUp(true);
    } else if (seen) {
      seen = false;
      setUp(false);
    }
  });
  window.addEventListener('focusin', (event) => {
    if (!typingIn(event.target)) return;
    // Up only if it already covers the window (the focus moved between fields); otherwise once it does
    seen = covered();
    setUp(seen);
  });
  // Before the field's own blur, so what a page changes for that already knows the keyboard is on its way
  window.addEventListener(
    'focusout',
    (event) => {
      if (typingIn(event.relatedTarget)) return;
      seen = false;
      fieldLeft();
    },
    true,
  );
}
watch();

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

/**
 * Web: whether the keyboard on the screen is on its way out with nothing being written any more, the window still small
 * for it. What was on the keyboard stays as it is until this ends, and then changes in one step. Always false elsewhere.
 */
export function useKeyboardLeaving(): boolean {
  return useSyncExternalStore(
    subscribeUp,
    () => leaving,
    () => false,
  );
}

/**
 * See `KeyboardKind`. Decided by the device, as everything that differs between a finger and a mouse in the kit
 * (`useHasTouch`): a touch screen (always on iOS and Android) types on the screen, a mouse comes with a real keyboard. It
 * is known as the page opens and doesn't change while one writes. A tablet with a keyboard attached counts as touch
 * (chips, no Tab completion), which still works.
 */
export function useKeyboardKind(): KeyboardKind {
  return useHasTouch() ? 'screen' : 'physical';
}

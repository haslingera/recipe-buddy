import { useSyncExternalStore } from 'react';
import { Platform, type PressableStateCallbackType } from 'react-native';

export type Interaction = 'pressed' | 'hovered' | null;

/**
 * The visible state of a Pressable. React Native Web adds `hovered` (mouse only, not touch) to the state;
 * it's missing from the React Native types, hence the cast. Pressed wins over hovered.
 */
export function interaction(state: PressableStateCallbackType): Interaction {
  if (state.pressed) return 'pressed';
  return (state as { hovered?: boolean }).hovered ? 'hovered' : null;
}

/**
 * Spread onto a Pressable. React Native Web waits 50ms before showing the pressed state, so a quick click shows
 * none at all and fast clicks feel uneven. A mouse can't start a scroll, so there it shows at once; touch keeps
 * the delay, so scrolling a list doesn't flash its rows. Native keeps React Native's own behaviour.
 * delayPressIn is a React Native Web prop missing from the React Native types, hence the cast.
 */
export const instantPress =
  Platform.OS === 'web' && typeof matchMedia === 'function' && matchMedia('(pointer: fine)').matches
    ? ({ delayPressIn: 0 } as object)
    : {};

const coarsePointer =
  Platform.OS === 'web' && typeof matchMedia === 'function' ? matchMedia('(pointer: coarse)') : null;

function onPointerChange(notify: () => void) {
  coarsePointer?.addEventListener('change', notify);
  return () => coarsePointer?.removeEventListener('change', notify);
}

function isTouch() {
  return Platform.OS !== 'web' || Boolean(coarsePointer?.matches);
}

/**
 * Whether the main way of pointing is a finger: always on iOS and Android, and on the web when the device says so (it
 * follows a change, e.g. a browser switched to its phone view). Things that only help with a finger, like unit chips,
 * show only then; things about a keyboard, like shortcut hints, only when not.
 */
export function useHasTouch(): boolean {
  return useSyncExternalStore(onPointerChange, isTouch, isTouch);
}

/**
 * For cleanup that `focusMovesToButton` held back: runs it once the click on that button has arrived and been handled,
 * when moving the page can't lose it any more. It is skipped if the field that was left (`event`'s target) has the
 * focus again by then. Web only, like the case it is for.
 */
export function afterClick(event: unknown, cleanup: () => void) {
  if (Platform.OS !== 'web') return;
  const field = (event as { target?: unknown }).target;
  window.addEventListener(
    'click',
    () =>
      setTimeout(() => {
        if (document.activeElement !== field) cleanup();
      }),
    // Capture, so a button that stops the click from bubbling can't keep it from arriving here
    { capture: true, once: true },
  );
}

/** Focuses a text field with the cursor after its text, `length` characters long. */
export function focusAtEnd(input: { focus: () => void }, length: number) {
  // On Android a field that was only just added isn't ready yet, and a focus right away is lost (no cursor, no
  // keyboard): it waits a frame there
  if (Platform.OS === 'android') {
    requestAnimationFrame(() => focusNow(input, length));
    return;
  }
  focusNow(input, length);
}

function focusNow(input: { focus: () => void }, length: number) {
  input.focus();
  // The web's field is a DOM element; iOS and Android have their own name for the same thing
  const field = input as { setSelectionRange?: (from: number, to: number) => void; setSelection?: (from: number, to: number) => void };
  if (field.setSelectionRange) field.setSelectionRange(length, length);
  else field.setSelection?.(length, length);
}

/**
 * The key of a key press (web) and which modifiers are held. React Native Web adds the modifiers to the event;
 * the React Native types don't know them, hence the cast.
 */
export function keyOf(event: { nativeEvent: object }) {
  const { key, shiftKey, metaKey, ctrlKey } = event.nativeEvent as { key: string; shiftKey?: boolean; metaKey?: boolean; ctrlKey?: boolean };
  return { key, shift: Boolean(shiftKey), mod: Boolean(metaKey || ctrlKey) };
}

/**
 * Spread onto a text input. Tells password managers (Dashlane, 1Password, LastPass, Bitwarden, Proton Pass) to leave
 * the field alone, which they otherwise offer to fill when a label or name looks like part of a form they know,
 * such as "Title". `autocomplete="off"` alone isn't respected by them, hence one attribute per manager. Becomes
 * data-* attributes on the web; nothing elsewhere. dataSet is a React Native Web prop missing from the React
 * Native types, hence the cast.
 */
export const noAutofill =
  Platform.OS === 'web'
    ? ({
        autoComplete: 'off',
        dataSet: { formType: 'other', '1pIgnore': 'true', lpignore: 'true', bwignore: 'true', protonpassIgnore: 'true' },
      } as object)
    : {};

/**
 * Lets a row react to the mouse as a whole, however it is split into parts. A part's own hover state flickers when the
 * pointer moves from one part to the next (a frame passes with none of them hovered), so the row itself shows it, in
 * CSS (see WebStyles): `pill` fills the row, `field` gives the text field in it its hover border. Becomes a
 * data-* attribute on the web; nothing elsewhere. dataSet is a React Native Web prop missing from the React Native
 * types, hence the cast.
 */
export const hoverGroup = {
  row: (kind: 'pill' | 'field') => (Platform.OS === 'web' ? ({ dataSet: { hoverRow: kind } } as object) : {}),
  /**
   * Something inside such a row that only shows while the row is hovered or a button in it has keyboard focus, e.g.
   * its remove button. Where there is no hover (touch, iOS, Android) it always shows.
   */
  reveal: Platform.OS === 'web' ? ({ dataSet: { hoverReveal: 'true' } } as object) : {},
};

/**
 * Whether a blur event moves the focus to a button (web). Cleaning up on blur (removing an empty row) moves the
 * page under the pointer before the click on that button arrives, so the click is lost; a list leaves its cleanup
 * to the button then. Moving to a text field, or nowhere, is safe.
 */
export function focusMovesToButton(event: unknown): boolean {
  if (Platform.OS !== 'web') return false;
  const e = event as { relatedTarget?: Element | null; nativeEvent?: { relatedTarget?: Element | null } };
  const next = e?.relatedTarget ?? e?.nativeEvent?.relatedTarget ?? null;
  return next !== null && next.tagName !== 'INPUT' && next.tagName !== 'TEXTAREA';
}

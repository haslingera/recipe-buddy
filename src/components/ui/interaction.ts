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

/**
 * Whether the main way of pointing is a finger: always on iOS and Android, and on the web when the device says so.
 * Things that only help with a finger, like unit chips above the keyboard, show only then.
 */
export const hasTouch = Platform.OS !== 'web' || (typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches);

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

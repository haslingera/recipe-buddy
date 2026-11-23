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
 * Show something only while its row is hovered or holds the keyboard focus (web, with a mouse). Spread `row` onto the
 * row and `target` onto what appears. With a finger there is no hover, so the target simply stays visible there; a
 * list that wants it gone on touch leaves it out itself. Becomes data-* attributes on the web (see WebStyles);
 * nothing elsewhere. dataSet is a React Native Web prop missing from the React Native types, hence the cast.
 */
export const hoverReveal = {
  row: Platform.OS === 'web' ? ({ dataSet: { revealRow: 'true' } } as object) : {},
  target: Platform.OS === 'web' ? ({ dataSet: { revealTarget: 'true' } } as object) : {},
};

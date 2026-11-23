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

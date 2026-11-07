import { Platform } from 'react-native';

/**
 * Spread onto a Pressable inside a clipping frame (list rows, menu items) so its keyboard focus ring
 * is drawn inside it instead of being cut off. Becomes data-focus-ring="inset" on the web; nothing elsewhere.
 * dataSet is a React Native Web prop missing from the React Native types, hence the cast.
 */
export const insetFocusRing = Platform.OS === 'web' ? ({ dataSet: { focusRing: 'inset' } } as object) : {};

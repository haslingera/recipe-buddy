import { Platform } from 'react-native';

import { colors } from '@/theme';

/**
 * The caret, the selection and its handles in the app's color, for every text input. Android otherwise draws them in
 * the system's green; iOS takes the caret from `selectionColor`, Android the highlight (which has to be see-through,
 * or the selected text would be covered) and its own props for the caret and the handles.
 */
export const caret = {
  selectionColor: Platform.select({ ios: colors.accent, default: colors.accentWash }),
  cursorColor: colors.accent,
  selectionHandleColor: colors.accent,
} as const;

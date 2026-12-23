import { Platform, StyleSheet, View } from 'react-native';

import { colors, radius } from '@/theme';

/** How far the soft ring reaches past the field's frame, as the web's `box-shadow: 0 0 0 4px` (WebStyles.web.tsx). */
const reach = 4;

/**
 * The focus of a text field, the same on every platform: an accent frame and, around it, a soft accent ring (the
 * "double outline"). The web draws it in CSS (`:focus-visible`, which a text field matches while it is typed in); on
 * iOS and Android the field puts this behind itself while it has the focus and takes the accent frame
 * (`focusedFrame`). `filled` is the plum ring of a field RecipeBuddy filled in (`focusedFilledFrame`). Put it first in the field's box, so the field is drawn over it.
 */
export function FocusHalo({ visible, cornerRadius = radius.small, filled = false }: { visible: boolean; cornerRadius?: number; filled?: boolean }) {
  if (Platform.OS === 'web' || !visible) return null;
  return <View pointerEvents="none" style={[styles.halo, { borderRadius: cornerRadius + reach }, filled ? styles.filled : null]} />;
}

/** The accent frame of a focused field on iOS and Android (the web's comes from CSS). */
export const focusedFrame = Platform.select({ web: {}, default: { borderColor: colors.accent } });

/** The same for a field RecipeBuddy filled in: its plum frame, solid. */
export const focusedFilledFrame = Platform.select({ web: {}, default: { borderColor: colors.filled, borderStyle: 'solid' as const } });

const styles = StyleSheet.create({
  halo: { position: 'absolute', top: -reach, left: -reach, right: -reach, bottom: -reach, backgroundColor: `${colors.accent}33` },
  filled: { backgroundColor: `${colors.filled}33` },
});

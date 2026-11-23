import { StyleSheet, View } from 'react-native';

import { colors, spacing } from '@/theme';

/**
 * A quiet hairline. Between the major blocks of a screen the space around it comes on top of the screen's own gap;
 * `tight` is for between the rows of a list, with no space of its own.
 */
export function Divider({ tight = false }: { tight?: boolean }) {
  return <View accessibilityRole="none" style={[styles.line, !tight && styles.spaced]} />;
}

const styles = StyleSheet.create({
  line: { height: 1, backgroundColor: colors.border },
  spaced: { marginVertical: spacing.s },
});

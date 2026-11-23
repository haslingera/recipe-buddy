import { StyleSheet, View } from 'react-native';

import { colors, spacing } from '@/theme';

/** A quiet hairline between the major blocks of a screen. The space around it comes on top of the screen's own gap. */
export function Divider() {
  return <View accessibilityRole="none" style={styles.line} />;
}

const styles = StyleSheet.create({
  line: { height: 1, backgroundColor: colors.border, marginVertical: spacing.s },
});

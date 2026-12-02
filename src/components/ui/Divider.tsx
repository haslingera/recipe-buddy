import { StyleSheet, View } from 'react-native';

import { colors, spacing } from '@/theme';

import { Text } from './Text';

type Props = {
  /** No space of its own, for between the rows of a list. */
  tight?: boolean;
  /** A word in the middle of the line, like "or" between two ways of doing the same thing. Takes no space of its own. */
  label?: string;
};

/**
 * A quiet hairline. Between the major blocks of a screen the space around it comes on top of the screen's own gap;
 * `tight` is for between the rows of a list, with no space of its own.
 */
export function Divider({ tight = false, label }: Props) {
  if (label) {
    return (
      <View style={styles.labelled}>
        <View style={[styles.line, styles.grow]} />
        <Text variant="hint">{label}</Text>
        <View style={[styles.line, styles.grow]} />
      </View>
    );
  }
  return <View accessibilityRole="none" style={[styles.line, !tight && styles.spaced]} />;
}

const styles = StyleSheet.create({
  line: { height: 1, backgroundColor: colors.border },
  spaced: { marginVertical: spacing.s },
  labelled: { flexDirection: 'row', alignItems: 'center', gap: spacing.m },
  grow: { flex: 1 },
});

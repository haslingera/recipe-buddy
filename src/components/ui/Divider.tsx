import { StyleSheet, View } from 'react-native';

import { colors, spacing } from '@/theme';

import { Button } from './Button';
import { CaretDownIcon, CaretRightIcon } from './icons';
import { controlMetrics } from './size';
import { Text } from './Text';

type Props = {
  /** No space of its own, for between the rows of a list. */
  tight?: boolean;
  /** A word in the middle of the line, like "or" between two ways of doing the same thing. Takes no space of its own. */
  label?: string;
  /** With a `label`: `start` puts it at the line's start, as a section's name (the grocery list's "Recently ticked off"). */
  align?: 'center' | 'start';
  /**
   * With `align="start"`: the label is a small text `Button` that folds the section under it away, its caret before it
   * (pointing right while folded, down while open) on the line's start, where a list's boxes are.
   */
  fold?: { open: boolean; onToggle: () => void };
};

/**
 * A quiet hairline. Between the major blocks of a screen the space around it comes on top of the screen's own gap;
 * `tight` is for between the rows of a list, with no space of its own.
 */
export function Divider({ tight = false, label, align = 'center', fold }: Props) {
  if (label) {
    return (
      <View style={styles.labelled}>
        {align === 'center' ? <View style={[styles.line, styles.grow]} /> : null}
        {fold && align === 'start' ? (
          <Button
            variant="text"
            size="small"
            icon={fold.open ? CaretDownIcon : CaretRightIcon}
            label={label}
            expanded={fold.open}
            onPress={fold.onToggle}
            style={styles.fold}
          />
        ) : (
          <Text variant="hint">{label}</Text>
        )}
        <View style={[styles.line, styles.grow]} />
      </View>
    );
  }
  return <View accessibilityRole="none" style={[styles.line, !tight && styles.spaced]} />;
}

// The button's pill sits outside its caret and words, so the caret starts on the line's start
const foldPadding = controlMetrics('small').padding;

const styles = StyleSheet.create({
  line: { height: 1, backgroundColor: colors.border },
  spaced: { marginVertical: spacing.s },
  labelled: { flexDirection: 'row', alignItems: 'center', gap: spacing.m },
  grow: { flex: 1 },
  fold: { marginStart: -foldPadding, marginEnd: -foldPadding + spacing.xs },
});

import { StyleSheet, View } from 'react-native';

import { colors, spacing } from '@/theme';

import { CaretDownIcon, CaretRightIcon } from './icons';
import { Tappable } from './Tappable';
import { Text } from './Text';

type Props = {
  /** No space of its own, for between the rows of a list. */
  tight?: boolean;
  /** A word in the middle of the line, like "or" between two ways of doing the same thing. Takes no space of its own. */
  label?: string;
  /** With a `label`: `start` puts it at the line's start, as a section's name (the grocery list's "Recently ticked off"). */
  align?: 'center' | 'start';
  /**
   * With `align="start"`: the label folds the section under it away. A caret before it (pointing right while folded,
   * down while open) in the room of a `CheckRow`'s box, so the label starts where the rows' words do; the caret and
   * the label are one button.
   */
  fold?: { open: boolean; onToggle: () => void };
};

/**
 * A quiet hairline. Between the major blocks of a screen the space around it comes on top of the screen's own gap;
 * `tight` is for between the rows of a list, with no space of its own.
 */
export function Divider({ tight = false, label, align = 'center', fold }: Props) {
  if (label) {
    const Caret = fold?.open ? CaretDownIcon : CaretRightIcon;
    return (
      <View style={styles.labelled}>
        {align === 'center' ? <View style={[styles.line, styles.grow]} /> : null}
        {fold && align === 'start' ? (
          <Tappable label={label} expanded={fold.open} onPress={fold.onToggle} size="small" style={styles.fold}>
            <View style={styles.foldRow}>
              <View style={styles.caret}>
                <Caret size={18} color={colors.muted} />
              </View>
              <Text variant="hint">{label}</Text>
            </View>
          </Tappable>
        ) : (
          <Text variant="hint">{label}</Text>
        )}
        <View style={[styles.line, styles.grow]} />
      </View>
    );
  }
  return <View accessibilityRole="none" style={[styles.line, !tight && styles.spaced]} />;
}

// As wide as a `CheckRow`'s box, so the caret sits where the boxes are and the label where their words start
const markWidth = 24;

const styles = StyleSheet.create({
  line: { height: 1, backgroundColor: colors.border },
  spaced: { marginVertical: spacing.s },
  labelled: { flexDirection: 'row', alignItems: 'center', gap: spacing.m },
  grow: { flex: 1 },
  // The pill's room sits outside the caret, so the caret starts on the list's edge
  fold: { marginStart: -Tappable.inset, marginEnd: -Tappable.inset + spacing.xs },
  foldRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.m },
  caret: { width: markWidth, alignItems: 'center' },
});

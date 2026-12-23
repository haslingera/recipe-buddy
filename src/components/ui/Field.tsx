import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { colors, labelGap, spacing, textStyles } from '@/theme';

import { FilledMark } from './FilledMark';
import { Keycap } from './Keycap';
import { Text } from './Text';

type Props = {
  /** Shown above the content. Without it, only the content shows. */
  label?: string;
  /** A quiet note beside the label, e.g. "optional". */
  hint?: string;
  /** What is wrong with the input. It shows beside the label, in place of the hint, so nothing below moves. */
  error?: string | null;
  /** Says the content was filled in for the person (`FilledMark`), after the label, in place of the hint (it has a value now). */
  mark?: string | null;
  /** A keyboard shortcut after the hint, as a quiet keycap ("paste to replace ⌘V"). Only where there is a real keyboard. */
  shortcut?: string;
  style?: StyleProp<ViewStyle>;
  /** The control, and any message under it; they are all `labelGap` apart. */
  children: ReactNode;
};

/** A control with its label above. Every labelled control uses this, so labels sit the same way everywhere. */
export function Field({ label, hint, error, mark, shortcut, style, children }: Props) {
  return (
    <View style={[styles.field, style]}>
      {label ? (
        <View style={[styles.labelRow, mark && !error ? styles.markedRow : null]}>
          <Text variant="label">{label}</Text>
          {error ? (
            // As tall as the label, so the line stays as it is; read out when it appears
            <Text variant="label" color={colors.danger} accessibilityLiveRegion="polite">
              {error}
            </Text>
          ) : hint && !mark ? (
            <Text variant="hint">{hint}</Text>
          ) : null}
          {shortcut && !error && !mark ? (
            // In a room as tall as the label, so the line keeps its height with it
            <View style={styles.keycap}>
              <Keycap label={shortcut} />
            </View>
          ) : null}
          {mark && !error ? <FilledMark label={mark} /> : null}
        </View>
      ) : null}
      {children}
    </View>
  );
}

/** How far below the top of a field with a label its control starts, so something beside it can line up with it. */
Field.labelOffset = textStyles.label.lineHeight + labelGap;

const styles = StyleSheet.create({
  field: { gap: labelGap },
  labelRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: labelGap },
  // The mark brings its own dot, so it stands closer
  markedRow: { columnGap: spacing.xs },
  keycap: { height: textStyles.label.lineHeight, alignSelf: 'flex-start', justifyContent: 'center' },
});

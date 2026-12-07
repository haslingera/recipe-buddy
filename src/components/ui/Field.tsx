import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { colors, labelGap, textStyles } from '@/theme';

import { FilledMark } from './FilledMark';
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
  style?: StyleProp<ViewStyle>;
  /** The control, and any message under it; they are all `labelGap` apart. */
  children: ReactNode;
};

/** A control with its label above. Every labelled control uses this, so labels sit the same way everywhere. */
export function Field({ label, hint, error, mark, style, children }: Props) {
  return (
    <View style={[styles.field, style]}>
      {label ? (
        <View style={styles.labelRow}>
          <Text variant="label">{label}</Text>
          {error ? (
            // As tall as the label, so the line stays as it is; read out when it appears
            <Text variant="label" color={colors.accent} accessibilityLiveRegion="polite">
              {error}
            </Text>
          ) : hint && !mark ? (
            <Text variant="hint">{hint}</Text>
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
});

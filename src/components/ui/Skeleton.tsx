import { StyleSheet, View } from 'react-native';

import { colors, spacing } from '@/theme';

import { Breathing } from './Breathing';

type Props = {
  /** How many lines of text it stands in for; the last one is shorter, like the end of a paragraph. */
  lines?: number;
  /** Read out in place of the lines, e.g. "Translating…". */
  label: string;
  /** For hint text (14/19) rather than body text, like the nutrition sentence under the ingredients. */
  small?: boolean;
  /** In place of `lines`: one bar per row of a list or line of a paragraph, each as wide as given (percent), further apart. */
  widths?: readonly number[];
};

const lineHeight = 14;
// Hint text: lines 19 apart, so three bars are as tall as three lines of it
const smallLineHeight = 12;

/**
 * Lines that stand in for text that is on its way, like a recipe's steps while they are translated. They breathe
 * softly (not with reduced motion) and are as tall as the body text's lines, so the text takes their place without
 * the page jumping much.
 */
export function Skeleton({ lines = 2, label, small = false, widths }: Props) {
  if (widths)
    return (
      <View accessible accessibilityLabel={label} accessibilityRole="progressbar">
        <Breathing breath="waiting" style={styles.rows}>
          {widths.map((width, index) => (
            <View key={index} style={[styles.line, styles.row, { width: `${width}%` }]} />
          ))}
        </Breathing>
      </View>
    );
  return (
    <View accessible accessibilityLabel={label} accessibilityRole="progressbar">
      <Breathing breath="waiting" style={[styles.block, small ? styles.smallBlock : null]}>
        {Array.from({ length: lines }, (_, index) => (
          <View key={index} style={[styles.line, small ? styles.smallLine : null, index === lines - 1 && lines > 1 ? styles.last : null]} />
        ))}
      </Breathing>
    </View>
  );
}

const styles = StyleSheet.create({
  block: { gap: spacing.s, paddingVertical: (23 - lineHeight) / 2 },
  line: { height: lineHeight, borderRadius: lineHeight / 2, backgroundColor: colors.track, width: '100%' },
  smallBlock: { gap: 19 - smallLineHeight, paddingVertical: (19 - smallLineHeight) / 2 },
  smallLine: { height: smallLineHeight, borderRadius: smallLineHeight / 2 },
  last: { width: '62%' },
  rows: { gap: 14, paddingVertical: 4 },
  row: { height: 16, borderRadius: 8 },
});

import { Pressable, StyleSheet, View } from 'react-native';

import { colors, controlHeight, fonts, radius, spacing } from '@/theme';

import { checkMarkSize, checkRowGap } from './CheckRow';
import { withTap } from './haptics';
import { PlusIcon } from './icons';
import { instantPress, interaction } from './interaction';
import { controlMetrics } from './size';
import { fillStyle, useFills } from './surface';
import { Text } from './Text';

type Props = {
  label: string;
  onPress: () => void;
  /**
   * Pulls the button left so its circle sits on the content's left edge, in line with the headings above it.
   * Leave it out for a second button next to the first.
   */
  flush?: boolean;
  /** For a button at the right end of a line: pulls it right so its label ends on the content's right edge. */
  flushEnd?: boolean;
  /**
   * Above or under a list of small `CheckRow`s: as tall as they are, the circle is as big as their mark and the label starts where theirs do, so the plus
   * lines up with the boxes.
   */
  besideChecks?: boolean;
};

// The circle sits in the round end of the pill with the same margin all around
const badgeSize = 28;
const inset = (controlHeight - badgeSize) / 2;
const checkMetrics = controlMetrics('small');
const checkInset = (checkMetrics.height - checkMarkSize) / 2;
// Room after the label, in the pill's other round end
const endPadding = 20;

/** "+ Add …", e.g. at the end of a list or beside a page title: a plus in a circle, and a label. */
export function AddButton({ label, onPress, flush = true, flushEnd = false, besideChecks = false }: Props) {
  const fills = useFills();

  return (
    <Pressable
      {...instantPress}
      accessibilityRole="button"
      hitSlop={besideChecks ? checkMetrics.hitSlop : undefined}
      onPress={withTap(onPress)}
      style={(state) => [
        styles.button,
        besideChecks && styles.besideChecks,
        flush && (besideChecks ? styles.flushBesideChecks : styles.flush),
        flushEnd && styles.flushEnd,
        fillStyle(interaction(state), fills),
      ]}
    >
      <View style={[styles.badge, besideChecks && styles.checkBadge]}>
        <PlusIcon size={besideChecks ? 16 : 18} color={colors.accent} />
      </View>
      {/* One line, like Button's label: Android can measure it too narrow and push its last word out of sight ("Add"
          for "Add ingredient") */}
      <Text numberOfLines={1} color={colors.accent} style={[styles.label, besideChecks && styles.checkLabel]}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  // The circle sits in the round end of the pill with the same margin all around
  button: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s,
    minHeight: controlHeight,
    paddingStart: inset,
    paddingEnd: endPadding,
    borderRadius: radius.pill,
  },
  // As tall as a small `CheckRow`
  besideChecks: { gap: checkRowGap, paddingStart: checkInset, minHeight: checkMetrics.height },
  flush: { marginStart: -inset },
  flushBesideChecks: { marginStart: -checkInset },
  flushEnd: { marginEnd: -endPadding },
  badge: {
    width: badgeSize,
    height: badgeSize,
    borderRadius: badgeSize / 2,
    backgroundColor: colors.accentWash,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkBadge: { width: checkMarkSize, height: checkMarkSize, borderRadius: checkMarkSize / 2 },
  // Beside checkboxes it can carry a name someone typed: it ends in an ellipsis rather than leaving the row
  checkLabel: { flexShrink: 1 },
  label: { fontFamily: fonts.bodyMedium, fontSize: 15, lineHeight: 20 },
});


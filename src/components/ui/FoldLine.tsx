import { StyleSheet, View } from "react-native";

import { colors, spacing } from "@/theme";

import { Button } from "./Button";
import { controlMetrics } from "./size";
import { Toggle, trackHeight } from "./Toggle";

type Props = {
  /** What the switch says, e.g. "Show ticked off items · 3". It stays the same, on or off. */
  label: string;
  open: boolean;
  onToggle: () => void;
  /** The action at its end, e.g. "Clear": always there, folded or not. */
  action?: { label: string; onPress: () => void };
};

/**
 * The line that folds a part of a list away, e.g. what was ticked off: a small `Toggle` at the start, its switch on the
 * list's edge with the rows' marks, a hairline, and an action at the end, a small text button (e.g. "Clear") whose words
 * end on the list's other edge and whose pill ends with the rows' hover. As tall as a small row. The switch is on while
 * the part shows.
 */
export function FoldLine({ label, open, onToggle, action }: Props) {
  return (
    <View style={styles.line}>
      <View style={styles.toggle}>
        <Toggle size="small" label={label} value={open} onChange={onToggle} />
      </View>
      <View style={styles.hairline} />
      {action ? <Button variant="text" size="small" label={action.label} onPress={action.onPress} /> : null}
    </View>
  );
}

// As tall as a small row; the action's words end where the list does, its pill past it by the button's own padding
const metrics = controlMetrics("small");
const button = controlMetrics("small");
/** Above and below the switch's track in the line: what lines its track up with something under it (like `rowMarkRoom` for a row's box). */
export const foldLineMarkRoom = (metrics.height - trackHeight) / 2;

const styles = StyleSheet.create({
  line: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "stretch",
    minHeight: metrics.height,
    marginEnd: -button.padding,
  },
  toggle: { flexShrink: 1, alignItems: "flex-start" },
  // From the label to the action's pill, whose padding is the room before its words
  hairline: { flex: 1, height: 1, backgroundColor: colors.border, marginStart: spacing.m },
});

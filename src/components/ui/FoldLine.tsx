import { StyleSheet, View } from "react-native";

import { Button } from "./Button";
import { controlMetrics } from "./size";
import { Toggle } from "./Toggle";

type Props = {
  /** What the switch says, e.g. "Show ticked off items · 3". It stays the same, on or off. */
  label: string;
  open: boolean;
  onToggle: () => void;
  /** The action at its end, e.g. "Clear": always there, folded or not. */
  action?: { label: string; onPress: () => void };
};

/**
 * The line that folds a part of a list away, e.g. what was ticked off: a small `Toggle` at the start, its switch lined
 * up with the rows' marks, and an action at the end, a small text button (e.g. "Clear") whose words end where the list
 * does. The switch is on while the part shows.
 */
export function FoldLine({ label, open, onToggle, action }: Props) {
  return (
    <View style={styles.line}>
      <View style={styles.toggle}>
        <Toggle size="small" label={label} value={open} onChange={onToggle} />
      </View>
      {action ? <Button variant="text" size="small" label={action.label} onPress={action.onPress} /> : null}
    </View>
  );
}

// As tall as a default control; the action's words end where the list does, past it by the button's own padding
const metrics = controlMetrics("default");
const button = controlMetrics("small");

const styles = StyleSheet.create({
  line: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "stretch",
    minHeight: metrics.height,
    marginEnd: -button.padding,
  },
  toggle: { flex: 1, alignItems: "flex-start" },
});

import { useState } from "react";
import { Platform, Pressable, StyleSheet, View } from "react-native";

import { colors, fonts, radius } from "@/theme";

import { Button } from "./Button";
import { withTap } from "./haptics";
import { hoverGroup, instantPress, interaction } from "./interaction";
import { controlMetrics } from "./size";
import { fillStyle, SurfaceContext, useFills } from "./surface";
import { Text } from "./Text";

type Props = {
  /** What the line says, e.g. "Show ticked off items · 3"; it says what a press does, so it changes as it opens. */
  label: string;
  open: boolean;
  onToggle: () => void;
  /** The action at its end, e.g. "Clear": always there, folded or not. */
  action?: { label: string; onPress: () => void };
};

/**
 * The line that folds a part of a list away, e.g. what was ticked off. Shaped like a button as wide as the list (48px,
 * the button's side padding and round ends) and hovered as one shape across its whole width, like a row with buttons in
 * it. The line itself is a button that shows or hides (its words say which), with an action inside it at its end, a
 * small text button (e.g. "Clear").
 */
export function FoldLine({ label, open, onToggle, action }: Props) {
  const fills = useFills();
  // Pressed shows on the whole line, the action's part too, as one button
  const [pressed, setPressed] = useState(false);
  return (
    <View
      {...hoverGroup.row("pill")}
      // The web draws the focus ring round the whole line while its button has keyboard focus (WebStyles)
      {...(Platform.OS === "web"
        ? ({ dataSet: { foldLine: "true" } } as object)
        : {})}
      style={[
        styles.line,
        pressed ? fillStyle(interaction({ pressed: true }), fills) : null,
      ]}
    >
      <Pressable
        {...instantPress}
        accessibilityRole="button"
        aria-expanded={open}
        accessibilityLabel={label}
        onPress={withTap(onToggle)}
        onPressIn={() => setPressed(true)}
        onPressOut={() => setPressed(false)}
        style={styles.press}
      >
        <Text style={styles.label} color={colors.muted} numberOfLines={1}>
          {label}
        </Text>
      </Pressable>
      {action ? (
        // Like the buttons in a row: they take the darker fill on the hovered line
        <SurfaceContext.Provider value="filled">
          {/* A button keeps to the top of what holds it: centred in the line here */}
          <View style={styles.action}>
            <Button
              variant="text"
              size="small"
              label={action.label}
              onPress={action.onPress}
            />
          </View>
        </SurfaceContext.Provider>
      ) : null}
    </View>
  );
}

// Shaped like a button: its height (48px), its side padding and its round ends, as wide as the list. The action sits
// as far in from the end as from the top and bottom, so its round ends are concentric with the line's
const metrics = controlMetrics("default");
const button = controlMetrics("small");
const inset = (metrics.height - button.height) / 2;

const styles = StyleSheet.create({
  line: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "stretch",
    minHeight: metrics.height,
    paddingEnd: inset,
    borderRadius: radius.pill,
  },
  // The whole line but the action takes the press
  press: {
    flex: 1,
    alignSelf: "stretch",
    justifyContent: "center",
    paddingStart: metrics.padding,
    borderRadius: radius.pill,
  },
  action: { alignSelf: "center" },
  label: { fontFamily: fonts.body, fontSize: 15, lineHeight: 20 },
});

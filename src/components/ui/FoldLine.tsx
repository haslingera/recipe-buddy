import { Platform, Pressable, StyleSheet, View } from "react-native";

import { colors, fonts } from "@/theme";

import { Button } from "./Button";
import { withTap } from "./haptics";
import { hoverGroup, instantPress, interaction } from "./interaction";
import { controlMetrics } from "./size";
import { fillStyle, SurfaceContext, useFills } from "./surface";
import { Tappable } from "./Tappable";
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
 * The line that folds a part of a list away, e.g. what was ticked off. Built like the list's rows with buttons in them:
 * a full-width 44px line, hovered as one shape across its whole width, the line itself a button that shows or hides
 * (its words say which), and an action inside it at its end, a small text button (e.g. "Clear"). Its text starts on
 * the content's edge, where the rows' boxes start.
 */
export function FoldLine({ label, open, onToggle, action }: Props) {
  const fills = useFills();
  return (
    <View {...hoverGroup.row("pill")} style={styles.line}>
      <Pressable
        {...instantPress}
        accessibilityRole="button"
        aria-expanded={open}
        accessibilityLabel={label}
        onPress={withTap(onToggle)}
        // The web shows the hover on the whole line (`hoverGroup`); pressed, and where there is no hover, the press
        // shows on the part pressed
        style={(state) => [
          styles.press,
          Platform.OS === "web" && !state.pressed
            ? null
            : fillStyle(interaction(state), fills),
        ]}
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

// 44px, the room a finger needs; the rows' room before their box (6px), so the text starts on the content's edge
const height = 44;
const room = 6;
const button = controlMetrics("small");
// The button sits as far in from the line's end as from its top and bottom, its corners concentric with the line's
const inset = (height - button.height) / 2;
const corner = 15;

const styles = StyleSheet.create({
  line: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "stretch",
    minHeight: height,
    marginStart: -room,
    paddingEnd: inset,
    // Its hover ends where the rows' hover ends
    marginEnd: -Tappable.inset,
    borderTopLeftRadius: corner,
    borderBottomLeftRadius: corner,
    borderTopRightRadius: button.height / 2 + inset,
    borderBottomRightRadius: button.height / 2 + inset,
  },
  // The whole line but the action takes the press
  press: {
    flex: 1,
    alignSelf: "stretch",
    justifyContent: "center",
    paddingStart: room,
    borderTopLeftRadius: corner,
    borderBottomLeftRadius: corner,
  },
  action: { alignSelf: "center" },
  label: { fontFamily: fonts.body, fontSize: 15, lineHeight: 20 },
});

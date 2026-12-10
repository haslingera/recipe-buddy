import { useEffect, useState } from "react";
import { Animated, Pressable, StyleSheet, View } from "react-native";
import Svg, { Path } from "react-native-svg";

import { colors, fonts, motion, radius, spacing } from "@/theme";

import { withTap } from "./haptics";
import { instantPress, interaction } from "./interaction";
import { fillStyle, useFills } from "./surface";
import { Text } from "./Text";
import { Button } from "./Button";
import { controlMetrics } from "./size";
import { useToggleValue } from "./useToggleValue";

type Props = {
  /** What the line says, e.g. "Ticked off · 3". */
  label: string;
  open: boolean;
  onToggle: () => void;
  /** The action at the end, e.g. "Clear": it comes with what unfolds, and goes as it folds. */
  action?: { label: string; onPress: () => void };
};

/**
 * The line that folds a part of a list away, e.g. what was ticked off: the whole line (44px) is one button that shows
 * or hides it, with the set's down caret whose three points glide into an up caret as it opens (`motion.base`), rather
 * than turning. An action can sit at its end while it is open, as an accent word with its own 44px room, e.g. "Clear",
 * fading in and out with it. The text starts where the rows' text starts.
 */
export function FoldLine({ label, open, onToggle, action }: Props) {
  const fills = useFills();
  const turn = useToggleValue(open, motion.base);
  const [turned, setTurned] = useState(open ? 1 : 0);
  useEffect(() => {
    const id = turn.addListener(({ value }) => setTurned(value));
    return () => turn.removeListener(id);
  }, [turn]);
  return (
    <View style={styles.line}>
      <Pressable
        {...instantPress}
        accessibilityRole="button"
        aria-expanded={open}
        accessibilityLabel={label}
        onPress={withTap(onToggle)}
        style={styles.press}
      >
        {(state) => (
          <View style={[styles.toggle, fillStyle(interaction(state), fills)]}>
            <Text style={styles.label} color={colors.muted} numberOfLines={1}>
              {label}
            </Text>
            <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
              <Path
                fill="none"
                stroke={colors.muted}
                strokeWidth={1.9}
                strokeLinecap="round"
                strokeLinejoin="round"
                // The ends drop as the middle rises: down becomes up through a flat line, never a turn
                d={caret(turned)}
              />
            </Svg>
          </View>
        )}
      </Pressable>
      {action ? (
        <Animated.View
          style={styles.action}
          pointerEvents={open ? "auto" : "none"}
          aria-hidden={!open || undefined}
        >
          <Animated.View style={{ opacity: turn }}>
            <Button
              variant="text"
              size="small"
              label={action.label}
              onPress={action.onPress}
            />
          </Animated.View>
        </Animated.View>
      ) : null}
    </View>
  );
}

/**
 * The set's Alt Arrow Down ("M19 9L12 15L5 9") at 0, and the same three points mirrored at 1. Drawn from the value
 * rather than through an animated path, which would hand the browser's path an attribute it doesn't know.
 */
function caret(progress: number) {
  const ends = 9 + 6 * progress;
  const middle = 15 - 6 * progress;
  return `M19 ${ends}L12 ${middle}L5 ${ends}`;
}

// Shaped like a small text button (its height, side padding, gap and pill corners), in a 44px line for the finger
const height = 44;
const button = controlMetrics("small");

const styles = StyleSheet.create({
  // Pulled out by the buttons' padding, so the text lines up with the rows and the action ends at the content's edge
  line: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: height,
    marginHorizontal: -button.padding,
  },
  // The whole 44px line takes the press; what shows it (hover, pressed) is the button-sized pill inside
  press: { flex: 1, alignSelf: "stretch", justifyContent: "center" },
  toggle: {
    // As wide as its words and caret, like a text button
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    minHeight: button.height,
    gap: spacing.s,
    paddingHorizontal: button.padding,
    borderRadius: radius.pill,
  },
  action: { alignSelf: "center" },
  label: { fontFamily: fonts.body, fontSize: 15, lineHeight: 20 },
});

import { Text as NativeText, Pressable, StyleSheet } from "react-native";

import { colors, fonts } from "@/theme";

import { haptics } from "./haptics";
import { instantPress, interaction } from "./interaction";
import { fillStyle, useFills } from "./surface";

type Props = {
  label: string;
  onPress: () => void;
  /** "link" when it opens something elsewhere, like a website; "button" (default) when it acts in the app. */
  role?: "button" | "link";
  /**
   * On its own at the end of a line rather than inside a sentence, e.g. "Clear" on a fold line: 44px tall to press,
   * with the hover and pressed fill of a row (corners 15), its text at the fold line's 15px.
   */
  standalone?: boolean;
};

/**
 * An action written into a line of text, e.g. "olive oil, onion · Change ingredients": accent, a little bolder than
 * the text around it and underlined, no frame. The line is what marks it: the accent is nearly as dark as the grey text
 * around it, and bold text isn't always a link. Put it inside a `Text`, whose size it takes. A `standalone` one has no
 * line: its room and its fill show it can be pressed.
 */
export function TextLink({
  label,
  onPress,
  role = "button",
  standalone = false,
}: Props) {
  const fills = useFills();
  if (standalone)
    return (
      <Pressable
        {...instantPress}
        accessibilityRole={role}
        accessibilityLabel={label}
        onPress={() => {
          haptics.tap();
          onPress();
        }}
        style={(state) => [
          styles.standalone,
          fillStyle(interaction(state), fills),
        ]}
      >
        <NativeText
          numberOfLines={1}
          style={[styles.text, styles.standaloneText]}
        >
          {label}
        </NativeText>
      </Pressable>
    );
  return (
    <NativeText
      accessibilityRole={role}
      onPress={() => {
        haptics.tap();
        onPress();
      }}
      style={[styles.text, styles.inline]}
    >
      {label}
    </NativeText>
  );
}

const styles = StyleSheet.create({
  text: { color: colors.accent, fontFamily: fonts.bodySemiBold },
  // In the text's own color: Android takes no other color for the line
  inline: { textDecorationLine: "underline" },
  standalone: {
    minHeight: 44,
    justifyContent: "center",
    paddingHorizontal: 14,
    borderRadius: 15,
  },
  standaloneText: { fontSize: 15, lineHeight: 20 },
});

import { useState } from "react";
import { Platform, Pressable, StyleSheet, View } from "react-native";

import { colors, fonts, motion, radius, shadow, spacing } from "@/theme";

import { Appear } from "./Appear";
import type { Icon } from "./icons";
import { Keycap } from "./Keycap";
import { Text } from "./Text";

export type SuggestionCardRow = {
  key: string;
  label: string;
  /** clock: bought before; plus: a name to add (or what was typed); check (green): on the list already. */
  icon: Icon;
  /** The part of the label that matches what was typed, shown semibold. */
  match?: [start: number, end: number] | null;
  /** A short green note at the end, e.g. "on the list". */
  note?: string;
  /** Keys that take this row, shown as keycaps at its end ("return", "tab"). */
  keys?: string[];
  /** Shown green: on the list already. */
  onList?: boolean;
};

type Props = {
  rows: SuggestionCardRow[];
  /** The highlighted row (what Return takes), or null. */
  highlighted: number | null;
  /** The pointer moved onto a row. Only a real movement counts, so a card opening under a resting mouse keeps its highlight. */
  onHighlight: (index: number) => void;
  onPick: (index: number) => void;
  /** Accessible name of the list. */
  label: string;
};

/**
 * Suggestions in a small card under a line being written, with a real keyboard (`useKeyboardKind` physical): a row per
 * suggestion with its icon, the typed part semibold and the keys that take it. The highlighted row is what Return takes;
 * ↑ and ↓ move it (the screen does). Pressing a row takes it without taking the focus from the line.
 */
export function SuggestionCard({
  rows,
  highlighted,
  onHighlight,
  onPick,
  label,
}: Props) {
  // A movement counts for the rows it happened over: a new list opening under a resting mouse keeps its highlight
  const shown = rows.map((row) => row.key).join("\n");
  const [movedOver, setMovedOver] = useState<string | null>(null);
  const moved = movedOver === shown;
  if (!rows.length) return null;
  return (
    // Opens rising 4px as it fades in (`motion.fast`); with reduced motion it just shows
    <Appear distance={4} duration={motion.fast}>
      <View
        style={styles.card}
        accessibilityRole="menu"
        accessibilityLabel={label}
        // The line keeps the focus while a row is pressed (web: a press would otherwise move it away first)
        {...(Platform.OS === "web"
          ? ({
              onMouseDown: (event: { preventDefault: () => void }) =>
                event.preventDefault(),
            } as object)
          : {})}
        {...(Platform.OS === "web"
          ? ({ onPointerMove: () => setMovedOver(shown) } as object)
          : {})}
      >
        {rows.map((row, index) => {
          const IconComponent = row.icon;
          const chosen = index === highlighted;
          return (
            <Pressable
              key={row.key}
              accessibilityRole="menuitem"
              accessibilityState={{ selected: chosen }}
              focusable={false}
              onHoverIn={() => {
                if (moved) onHighlight(index);
              }}
              onPress={() => onPick(index)}
              style={(state) => [
                styles.row,
                (chosen || state.pressed) && styles.chosen,
              ]}
            >
              <IconComponent
                size={18}
                color={row.onList ? colors.green : colors.muted}
              />
              <Text style={styles.label} numberOfLines={1}>
                {row.match ? (
                  <>
                    {row.label.slice(0, row.match[0])}
                    <Text style={styles.matched}>
                      {row.label.slice(row.match[0], row.match[1])}
                    </Text>
                    {row.label.slice(row.match[1])}
                  </>
                ) : (
                  row.label
                )}
              </Text>
              {row.note ? (
                <Text style={styles.note} color={colors.green}>
                  {row.note}
                </Text>
              ) : null}
              {row.keys?.map((key) => (
                <Keycap key={key} label={key} />
              ))}
            </Pressable>
          );
        })}
      </View>
    </Appear>
  );
}

const styles = StyleSheet.create({
  card: {
    width: 320,
    maxWidth: "100%",
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    borderRadius: radius.medium,
    padding: 5,
    ...shadow.raised,
  },
  // A rounded row inside the card's corners: the card's 20 less its 5 of padding
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    minHeight: 40,
    paddingHorizontal: 10,
    borderRadius: radius.medium - 5,
  },
  chosen: { backgroundColor: colors.pressedFill },
  label: {
    flex: 1,
    fontFamily: fonts.body,
    fontSize: 16,
    lineHeight: 22,
    color: colors.text,
  },
  matched: { fontFamily: fonts.bodySemiBold },
  note: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 14,
    lineHeight: 18,
    marginEnd: spacing.xs,
  },
});

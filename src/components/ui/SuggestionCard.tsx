import { useState } from "react";
import { Platform, Pressable, StyleSheet, View } from "react-native";

import { colors, fonts, motion, radius, spacing } from "@/theme";

import { Appear } from "./Appear";
import { fadingShadow } from "./fadingShadow";
import { Text } from "./Text";

export type SuggestionCardRow = {
  key: string;
  label: string;
  /** The part of the label that matches what was typed, shown semibold. */
  match?: [start: number, end: number] | null;
  /** A short green note at the end, e.g. "on the list". */
  note?: string;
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
  /** Above its line (no room under it): the rows run upwards, the first (and so the highlight Return starts on)
   * nearest the line at the bottom, and it opens dropping towards the line rather than rising. */
  above?: boolean;
};

/**
 * Suggestions in a small card under a line being written, with a real keyboard (`useKeyboardKind` physical): a row per
 * suggestion with its icon, the typed part semibold, or over it where there is no room under it, running upwards. The
 * highlighted row is what Return takes; ↑ and ↓ move it (the screen does, the other way round when it is above). Pressing a row takes it without taking the focus from the line.
 */
export function SuggestionCard({
  rows,
  highlighted,
  onHighlight,
  onPick,
  label,
  above = false,
}: Props) {
  // A movement counts for the rows it happened over: a new list opening under a resting mouse keeps its highlight
  const shown = rows.map((row) => row.key).join("\n");
  const [movedOver, setMovedOver] = useState<string | null>(null);
  const moved = movedOver === shown;
  if (!rows.length) return null;
  return (
    // Opens moving 4px towards its line as it fades in (`motion.fast`); with reduced motion it just shows
    <Appear distance={above ? -4 : 4} duration={motion.fast}>
      <View
        style={[styles.card, above && styles.upwards]}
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
          const chosen = index === highlighted;
          return (
            <Pressable
              key={row.key}
              accessibilityRole="menuitem"
              accessibilityState={{ selected: chosen }}
              focusable={false}
              // On the web Pressable makes itself a tab stop whatever `focusable` says
              tabIndex={-1}
              onHoverIn={() => {
                if (moved) onHighlight(index);
              }}
              onPress={() => onPick(index)}
              style={(state) => [
                styles.row,
                (chosen || state.pressed) && styles.chosen,
              ]}
            >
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
                <Text style={styles.note} color={colors.muted}>
                  {row.note}
                </Text>
              ) : null}
            </Pressable>
          );
        })}
      </View>
    </Appear>
  );
}

// A row and the card's padding round them
const rowHeight = 40;
const padding = 5;

/** How tall the card is with this many rows, e.g. to decide whether it fits under a line or goes above it. */
export function suggestionCardHeight(rows: number) {
  return rows * rowHeight + 2 * padding + 2 * StyleSheet.hairlineWidth;
}

const styles = StyleSheet.create({
  // Rows bottom to top; the first stays first for a screen reader
  upwards: { flexDirection: "column-reverse" },
  card: {
    width: 320,
    maxWidth: "100%",
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    borderRadius: radius.medium,
    padding,
    ...fadingShadow.raised,
  },
  // A rounded row inside the card's corners: the card's 20 less its 5 of padding
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    minHeight: rowHeight,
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

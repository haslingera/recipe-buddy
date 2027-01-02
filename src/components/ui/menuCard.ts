import { Platform, StyleSheet } from 'react-native';

import { colors, radius, shadowAround } from '@/theme';

import { shadow } from './shadow';

/** The room between the card's edge and its rows. */
export const menuInset = 5;
/** How tall one row is. */
export const menuRowHeight = 40;

/** Between the card and its trigger, and between the card and the window's edge. */
const gap = 4;
const edge = 8;

/** How tall the card is with this many rows and lines between groups. */
function menuCardHeight(rows: number, groupLines = 0) {
  return rows * menuRowHeight + groupLines * (StyleSheet.hairlineWidth + 2 * menuInset) + 2 * menuInset + 2 * StyleSheet.hairlineWidth;
}

/**
 * Which way the card opens: below its trigger, or above it when it doesn't fit below and there is more room above.
 * `room` is the most its rows may take of the window; more of them scroll.
 */
export function menuSide({ top, height, rows, groupLines, window, insets }: {
  /** The trigger's top edge in the window, and its height. */
  top: number;
  height: number;
  rows: number;
  groupLines?: number;
  /** The window's height, and what the system's bars cover of it. */
  window: number;
  insets: { top: number; bottom: number };
}): { place: { top: number } | { above: number }; room: number } {
  const roomBelow = window - insets.bottom - (top + height) - gap - edge;
  const roomAbove = top - insets.top - gap - edge;
  const below = roomBelow >= menuCardHeight(rows, groupLines) || roomBelow >= roomAbove;
  return {
    place: below ? { top: top + height + gap } : { above: top - gap },
    room: Math.max(menuRowHeight, (below ? roomBelow : roomAbove) - menuCardHeight(0)),
  };
}

/**
 * The card a `Menu` and a `Select` open, like the suggestions under a grocery line (`SuggestionCard`): white with a
 * hairline edge, its rows inset in it with their own rounded fill, a hairline only between groups.
 */
export const menuCard = StyleSheet.create({
  // The card is two layers (see `MenuPopup`): its white shape with the hairline and the shadow behind
  shape: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    borderRadius: radius.medium,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    // On Android a shadow drawn around the card rather than an elevation, so it looks as it does everywhere else
    ...(Platform.OS === 'android' ? shadowAround(shadow.raised) : shadow.raised),
  },
  // In front, a clip of the same shape: the rows inside it, which a card longer than its room scrolls under its corners
  clip: { borderRadius: radius.medium, overflow: 'hidden' },
  // The rows, inset from the card's edge (and its hairline)
  content: { padding: menuInset + StyleSheet.hairlineWidth },
  // A rounded row inside the card's corners: the card's radius less its inset
  row: {
    minHeight: menuRowHeight,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 10,
    borderRadius: radius.medium - menuInset,
  },
  // Between two groups: a hairline across the card's inner width, with the inset's room above and below
  groupLine: { height: StyleSheet.hairlineWidth, backgroundColor: colors.border, marginVertical: menuInset },
});

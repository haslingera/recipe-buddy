import { Platform, StyleSheet } from 'react-native';

import { colors, radius, shadow } from '@/theme';

/** The room between the card's edge and its rows. */
export const menuInset = 5;
/** How tall one row is. */
export const menuRowHeight = 40;

/** How the card unfolds and goes (`MenuPopup`, `useMenuMotion`). */
export const menuMotion = {
  /** How tall the card starts, as a share of its height: it only unfolds the rest, so it is quick. */
  startHeight: 0.8,
  /** How visible its rows start: never fully transparent, the card's own fade carries them in. */
  startRows: 0.4,
  /** How far its rows start towards the trigger. */
  rowShift: 4,
  /** Opening: one move for the card's height and opacity and its rows. */
  openTime: 170,
  openCurve: [0.2, 0.8, 0.2, 1],
  closeCurve: [0.4, 0, 1, 1],
} as const;

/** How tall the card is with this many rows (and no group lines), e.g. to decide whether it fits below its trigger. */
export function menuCardHeight(rows: number) {
  return rows * menuRowHeight + 2 * menuInset + 2 * StyleSheet.hairlineWidth;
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
    ...(Platform.OS === 'android' ? null : shadow.raised),
  },
  // In front, a clip of the same shape: the rows inside it, which it cuts off while the card unfolds.
  // On Android it is the card itself, white with the hairline and the shadow: a view there is drawn over its siblings by
  // its elevation, so the clip would need the shape's, and a view with elevation but no background shows its own shadow
  // inside it, a wide grey frame over the card
  clip: {
    borderRadius: radius.medium,
    overflow: 'hidden',
    ...(Platform.OS === 'android'
      ? { backgroundColor: colors.surface, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border, elevation: shadow.raised.elevation }
      : null),
  },
  // The rows, inset from the card's edge (and its hairline)
  content: { padding: menuInset + (Platform.OS === 'android' ? 0 : StyleSheet.hairlineWidth) },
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

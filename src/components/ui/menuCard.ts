import { StyleSheet } from 'react-native';

import { colors, radius, shadow } from '@/theme';

/** The room between the card's edge and its rows. */
export const menuInset = 5;
/** How tall one row is. */
export const menuRowHeight = 40;

/** How tall the card is with this many rows (and no group lines), e.g. to decide whether it fits below its trigger. */
export function menuCardHeight(rows: number) {
  return rows * menuRowHeight + 2 * menuInset + 2 * StyleSheet.hairlineWidth;
}

/**
 * The card a `Menu` and a `Select` open, like the suggestions under a grocery line (`SuggestionCard`): white with a
 * hairline edge, its rows inset in it with their own rounded fill, a hairline only between groups.
 */
export const menuCard = StyleSheet.create({
  card: {
    position: 'absolute',
    padding: menuInset,
    borderRadius: radius.medium,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    ...shadow.raised,
  },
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

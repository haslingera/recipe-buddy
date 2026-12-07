import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { colors, photoAspectRatio, radius, spacing } from '@/theme';

import { withTap } from './haptics';
import { ChefHatIcon } from './icons';
import { instantPress, interaction } from './interaction';
import { fillStyle } from './surface';
import { Text } from './Text';

type Props = {
  title: string;
  description?: string;
  /** Small, after the description on its line, e.g. a rating. */
  descriptionEnd?: ReactNode;
  /** A small 4:3 picture at the start of the row. Without one a placeholder takes its place, so the titles stay in line. */
  media?: ReactNode;
  /** Without it the row is only shown (a stopped link in the list of sent recipes). */
  onPress?: () => void;
  /** Quieter, for something that is over. */
  dimmed?: boolean;
  /** The description in the accent color, for a row that wants something done (a link ready to review). */
  descriptionTone?: 'accent';
  /** A small control at the end of the row, outside its press area, e.g. a button that removes it. */
  trailing?: ReactNode;
};

/**
 * A row of a list without a frame: a small picture, then a title and a note, each on one line. Every row is as tall as
 * the next. Its hover fill reaches past the content's edges, so
 * the text stays on them.
 */
export function MediaRow({ title, description, descriptionEnd, media, onPress, dimmed = false, descriptionTone, trailing }: Props) {
  const row = (
    <Pressable
      {...instantPress}
      accessibilityRole={onPress ? 'link' : undefined}
      disabled={!onPress}
      onPress={onPress ? withTap(onPress) : undefined}
      style={(state) => [styles.row, onPress ? fillStyle(interaction(state)) : null, dimmed ? styles.dimmed : null]}
    >
      <View style={styles.media}>{media ?? <ChefHatIcon size={22} color={colors.muted} />}</View>
      <View style={styles.text}>
        <Text variant="cardTitle" numberOfLines={1}>
          {title}
        </Text>
        {description || descriptionEnd ? (
          <View style={styles.meta}>
            {description ? (
              <Text variant="hint" numberOfLines={1} style={styles.description} color={descriptionTone === 'accent' ? colors.accent : undefined}>
                {description}
              </Text>
            ) : null}
            {descriptionEnd}
          </View>
        ) : null}
      </View>
    </Pressable>
  );
  if (!trailing) return row;
  return (
    <View style={styles.withTrailing}>
      <View style={styles.flex}>{row}</View>
      {trailing}
    </View>
  );
}

// The same room above, below and before the picture, and the fill's corner is the picture's plus that room, so the
// two curves run side by side
const inset = spacing.s;

const styles = StyleSheet.create({
  dimmed: { opacity: 0.5 },
  withTrailing: { flexDirection: 'row', alignItems: 'center', gap: spacing.s },
  flex: { flex: 1, minWidth: 0 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.m,
    marginHorizontal: -inset,
    padding: inset,
    borderRadius: radius.small + inset,
  },
  text: { flex: 1, minWidth: 0 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: spacing.s },
  description: { flexShrink: 1 },
  media: {
    width: 64,
    aspectRatio: photoAspectRatio,
    borderRadius: radius.small,
    overflow: 'hidden',
    backgroundColor: colors.track,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

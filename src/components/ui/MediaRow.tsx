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
  /** A small 4:3 picture at the start of the row. Without one a placeholder takes its place, so the titles stay in line. */
  media?: ReactNode;
  onPress: () => void;
};

/**
 * A row of a list without a frame: a small picture, then a title and a note, each on one line. Every row is as tall as
 * the next. Its hover fill reaches past the content's edges, so
 * the text stays on them.
 */
export function MediaRow({ title, description, media, onPress }: Props) {
  return (
    <Pressable
      {...instantPress}
      accessibilityRole="link"
      onPress={withTap(onPress)}
      style={(state) => [styles.row, fillStyle(interaction(state))]}
    >
      <View style={styles.media}>{media ?? <ChefHatIcon size={22} color={colors.muted} />}</View>
      <View style={styles.text}>
        <Text variant="cardTitle" numberOfLines={1}>
          {title}
        </Text>
        {description ? (
          <Text variant="hint" numberOfLines={1}>
            {description}
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
}

// The same room above, below and before the picture, and the fill's corner is the picture's plus that room, so the
// two curves run side by side
const inset = spacing.s;

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.m,
    marginHorizontal: -inset,
    padding: inset,
    borderRadius: radius.small + inset,
  },
  text: { flex: 1, minWidth: 0 },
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

import { Camera, Pencil, X } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';

import { colors, photoBannerHeight, radius, spacing } from '@/theme';

import { withTap } from './haptics';
import { IconButton } from './IconButton';
import { instantPress, interaction } from './interaction';
import { Photo } from './Photo';
import { fillStyle } from './surface';
import { Text } from './Text';

type Props = {
  /** The photo (a file or web address, or a bundled image), or null for none yet. */
  source: string | number | null;
  /** What the photo shows, for screen readers. */
  photoLabel: string;
  /** The dashed area without a photo, e.g. "Add a photo". */
  addLabel: string;
  changeLabel: string;
  removeLabel: string;
  /** Tapping the empty area, or the pencil on a photo: choose where the photo comes from. */
  onPick: () => void;
  onRemove: () => void;
  /** Stretches to the height of its parent (which then needs a height of its own) instead of being a low banner. */
  fill?: boolean;
};

/**
 * The cover photo in a form: a dashed area to tap while empty, the photo with change and remove buttons once set. It is a
 * low full-width banner, or with `fill` as tall as its parent; either way the photo is cropped to fit it.
 */
export function PhotoField({ source, photoLabel, addLabel, changeLabel, removeLabel, onPick, onRemove, fill = false }: Props) {
  const size = fill ? styles.fill : styles.banner;

  if (source === null) {
    return (
      <Pressable
        {...instantPress}
        accessibilityRole="button"
        onPress={withTap(onPick)}
        style={(state) => [styles.empty, size, fillStyle(interaction(state))]}
      >
        <View style={styles.circle}>
          <Camera size={22} color={colors.accent} strokeWidth={2} />
        </View>
        <Text variant="bodyStrong" color={colors.accent}>
          {addLabel}
        </Text>
      </Pressable>
    );
  }

  return (
    <View style={[styles.filled, size]}>
      <Photo fill source={source} label={photoLabel} />
      <View style={styles.actions}>
        <IconButton floating icon={Pencil} label={changeLabel} onPress={onPick} />
        <IconButton floating icon={X} label={removeLabel} onPress={onRemove} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: { width: '100%', height: photoBannerHeight },
  // Never lower than the banner, so the buttons on a photo always fit
  fill: { flex: 1, minHeight: photoBannerHeight },
  empty: {
    borderRadius: radius.medium,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.s,
  },
  circle: {
    width: 44,
    height: 44,
    borderRadius: radius.pill,
    backgroundColor: colors.accentWash,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filled: { borderRadius: radius.medium, overflow: 'hidden', borderWidth: 1.5, borderColor: colors.border },
  actions: { position: 'absolute', right: spacing.m, bottom: spacing.m, flexDirection: 'row', gap: spacing.s },
});

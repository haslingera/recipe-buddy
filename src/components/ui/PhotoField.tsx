import { Camera, Pencil, X } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';

import { colors, photoAspectRatio, radius, spacing } from '@/theme';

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
};

/** The cover photo in a form: a dashed 4:3 area to tap while empty, the photo with change and remove buttons once set. */
export function PhotoField({ source, photoLabel, addLabel, changeLabel, removeLabel, onPick, onRemove }: Props) {
  if (source === null) {
    return (
      <Pressable
        {...instantPress}
        accessibilityRole="button"
        onPress={withTap(onPick)}
        style={(state) => [styles.empty, fillStyle(interaction(state))]}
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
    <View style={styles.filled}>
      <Photo source={source} label={photoLabel} />
      <View style={styles.actions}>
        <IconButton floating icon={Pencil} label={changeLabel} onPress={onPick} />
        <IconButton floating icon={X} label={removeLabel} onPress={onRemove} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  empty: {
    width: '100%',
    aspectRatio: photoAspectRatio,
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
  filled: { width: '100%', borderRadius: radius.medium, overflow: 'hidden', borderWidth: 1.5, borderColor: colors.border },
  actions: { position: 'absolute', right: spacing.m, bottom: spacing.m, flexDirection: 'row', gap: spacing.s },
});

import { Image } from 'expo-image';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { colors, motion, photoAspectRatio, radius } from '@/theme';

type Props = {
  /** An image file or web address, or a bundled image (`require`). null while it is still being looked up: only the frame shows. */
  source: string | number | null;
  /** What the photo shows, for screen readers. */
  label: string;
  /** Rounds all four corners (a photo on its own). Leave it off inside a card, whose frame clips the corners. */
  rounded?: boolean;
  /** Fills the box its parent gives it (which needs a size of its own) instead of keeping 4:3, cropping the photo to fit. */
  fill?: boolean;
  style?: StyleProp<ViewStyle>;
};

/** A cover photo: 4:3 unless it `fill`s a box, cropped to fill, fading in over a light grey frame once it has loaded. */
export function Photo({ source, label, rounded = false, fill = false, style }: Props) {
  return (
    <View style={[styles.frame, fill ? styles.fill : styles.ratio, rounded && styles.rounded, style]}>
      {source !== null ? (
        <Image
          source={source}
          accessibilityLabel={label}
          contentFit="cover"
          transition={motion.base}
          style={StyleSheet.absoluteFill}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { backgroundColor: colors.track, overflow: 'hidden' },
  ratio: { width: '100%', aspectRatio: photoAspectRatio },
  fill: StyleSheet.absoluteFill,
  rounded: { borderRadius: radius.medium },
});

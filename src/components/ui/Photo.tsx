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
  style?: StyleProp<ViewStyle>;
};

/** A cover photo: always 4:3, cropped to fill, fading in over a beige frame once it has loaded. */
export function Photo({ source, label, rounded = false, style }: Props) {
  return (
    <View style={[styles.frame, rounded && styles.rounded, style]}>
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
  frame: { width: '100%', aspectRatio: photoAspectRatio, backgroundColor: colors.track, overflow: 'hidden' },
  rounded: { borderRadius: radius.medium },
});

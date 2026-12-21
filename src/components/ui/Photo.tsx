import { Image } from 'expo-image';
import { useRef, type ComponentRef } from 'react';
import { Platform, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { colors, motion, photoAspectRatio, radius } from '@/theme';

import { haptics } from './haptics';

type Props = {
  /** An image file or web address, or a bundled image (`require`). null while it is still being looked up: only the frame shows. */
  source: string | number | null;
  /** What the photo shows, for screen readers. */
  label: string;
  /** Rounds all four corners (a photo on its own). Leave it off inside a card, whose frame clips the corners. */
  rounded?: boolean;
  /** Fills the box its parent gives it (which needs a size of its own) instead of keeping 4:3, cropping the photo to fit. */
  fill?: boolean;
  /**
   * Makes the photo a button that opens it larger (`PhotoViewer`), with the zoom-in cursor on the web. It is given the
   * photo's own view, for the viewer to grow out of and go back into.
   */
  onPress?: (view: ComponentRef<typeof View>) => void;
  /** With `onPress`: what pressing does, for screen readers, e.g. "Opens the photo larger". */
  pressHint?: string;
  style?: StyleProp<ViewStyle>;
  /** Shows the image at once instead of fading it in: one already on the screen elsewhere (`PhotoViewer`). */
  instant?: boolean;
};

/** A cover photo: 4:3 unless it `fill`s a box, cropped to fill, fading in over a light grey frame once it has loaded. */
export function Photo({ source, label, rounded = false, fill = false, onPress, pressHint, style, instant = false }: Props) {
  const view = useRef<ComponentRef<typeof View>>(null);
  const frame = [styles.frame, fill ? styles.fill : styles.ratio, rounded && styles.rounded, style];
  const image =
    source !== null ? (
      <Image
        source={source}
        accessibilityLabel={onPress ? undefined : label}
        contentFit="cover"
        transition={instant ? 0 : motion.base}
        style={StyleSheet.absoluteFill}
      />
    ) : null;
  if (!onPress) return <View style={frame}>{image}</View>;
  return (
    <Pressable
      ref={view}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={pressHint}
      onPress={() => {
        haptics.tap();
        if (view.current) onPress(view.current);
      }}
      style={[frame, Platform.OS === 'web' && styles.zoomIn]}
    >
      {image}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  frame: { backgroundColor: colors.track, overflow: 'hidden' },
  ratio: { width: '100%', aspectRatio: photoAspectRatio },
  fill: StyleSheet.absoluteFill,
  rounded: { borderRadius: radius.medium },
  // The cursor says it opens larger, rather than the pointing hand of a button
  zoomIn: { cursor: 'zoom-in' } as unknown as ViewStyle,
});

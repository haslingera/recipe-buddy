import { createElement } from 'react';
import { StyleSheet, View } from 'react-native';

import { colors, labelGap, radius } from '@/theme';

import { Text } from './Text';

type Props = {
  /** The page to show, of this app. */
  src: string;
  /** Above the frame: which device it stands for ("Phone · 390"). */
  label: string;
  /** The device's window in CSS pixels: the page inside lays itself out for this size. */
  width: number;
  height: number;
  /** How much smaller it is drawn, so several fit side by side (1 = as large as on the device). */
  scale: number;
};

/**
 * A page of the app as a device of the given size shows it, drawn smaller: the screen atlas puts a phone, a tablet and
 * a computer side by side with it. The page inside is live; it can be scrolled and used.
 */
export function DeviceFrame({ src, label, width, height, scale }: Props) {
  return (
    <View style={styles.device}>
      <Text variant="label" color={colors.muted}>
        {label}
      </Text>
      <View style={[styles.screen, { width: Math.round(width * scale), height: Math.round(height * scale) }]}>
        {createElement('iframe', {
          src,
          title: label,
          style: {
            width,
            height,
            border: 0,
            display: 'block',
            // The box around it is the drawn (smaller) size; in a flex box the frame would shrink to it and the page
            // inside would lay itself out for a window that short
            flexShrink: 0,
            background: colors.background,
            transform: `scale(${scale})`,
            transformOrigin: '0 0',
          },
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  device: { gap: labelGap, flexShrink: 0 },
  screen: { borderRadius: radius.small, borderWidth: 1, borderColor: colors.borderStrong, overflow: 'hidden', backgroundColor: colors.background },
});

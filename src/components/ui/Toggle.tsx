import { useEffect, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, View } from 'react-native';

import { colors, motion, radius, shadow, spacing } from '@/theme';

import { haptics } from './haptics';
import { instantPress, interaction } from './interaction';
import { controlMetrics, type ControlSize } from './size';
import { fillStyle, useFills } from './surface';
import { useReduceMotion } from './Appear';
import { Tappable } from './Tappable';
import { Text } from './Text';

type Props = {
  label: string;
  value: boolean;
  onChange: (value: boolean) => void;
  /** small: as tall as a small button, e.g. beside a heading or a stepper. */
  size?: ControlSize;
};

const trackWidth = 48;
const trackHeight = 30;
const thumb = 24;
const margin = (trackHeight - thumb) / 2;

/**
 * An on/off switch with its label to the right of it, in a pill that shows the hover and pressed fill like the other
 * controls. The pill is pulled back, so the switch itself stands on the left edge of the content. The thumb slides.
 */
export function Toggle({ label, value, onChange, size = 'default' }: Props) {
  const { height, hitSlop } = controlMetrics(size);
  const fills = useFills();
  const reduce = useReduceMotion();
  const [progress] = useState(() => new Animated.Value(value ? 1 : 0));
  // The room around the switch inside the pill, the same on the left, above and below it
  const room = (height - trackHeight) / 2;

  useEffect(() => {
    if (reduce) {
      progress.setValue(value ? 1 : 0);
      return;
    }
    const animation = Animated.timing(progress, {
      toValue: value ? 1 : 0,
      duration: motion.base,
      easing: Easing.inOut(Easing.ease),
      useNativeDriver: false,
    });
    animation.start();
    return () => animation.stop();
  }, [value, reduce, progress]);

  return (
    <Pressable
      {...instantPress}
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: value }}
      aria-checked={value}
      hitSlop={hitSlop}
      onPress={() => {
        haptics.select();
        onChange(!value);
      }}
      style={(state) => [
        styles.pill,
        { minHeight: height, paddingStart: room, paddingEnd: Tappable.inset, marginStart: -room },
        fillStyle(interaction(state), fills),
      ]}
    >
      <Animated.View
        style={[
          styles.track,
          { backgroundColor: progress.interpolate({ inputRange: [0, 1], outputRange: [colors.borderStrong, colors.accent] }) },
        ]}
      >
        <Animated.View
          style={[
            styles.thumb,
            { transform: [{ translateX: progress.interpolate({ inputRange: [0, 1], outputRange: [0, trackWidth - thumb - 2 * margin] }) }] },
          ]}
        />
      </Animated.View>
      <View style={styles.label}>
        <Text variant="bodyStrong">{label}</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  // Only as wide as its content, so a hover doesn't reach across the page
  pill: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: spacing.m, borderRadius: radius.pill },
  track: { width: trackWidth, height: trackHeight, borderRadius: radius.pill, justifyContent: 'center', paddingHorizontal: margin },
  thumb: { width: thumb, height: thumb, borderRadius: thumb / 2, backgroundColor: colors.surface, ...shadow.thumb },
  label: { flexShrink: 1 },
});

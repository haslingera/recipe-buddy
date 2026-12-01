import { useEffect, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, View } from 'react-native';

import { colors, motion, radius, shadow, spacing } from '@/theme';

import { useReduceMotion } from './Appear';
import { haptics } from './haptics';
import { instantPress, interaction } from './interaction';
import { controlMetrics, type ControlSize } from './size';
import { Text } from './Text';

type Props = {
  label: string;
  value: boolean;
  onChange: (value: boolean) => void;
  /** small: as tall as a small button, e.g. beside a heading or a stepper. */
  size?: ControlSize;
  /** A few words beside the label, in a quieter voice. Cut off with an ellipsis rather than moved to a new line. */
  hint?: string;
};

const trackWidth = 48;
const trackHeight = 30;
const thumb = 24;
const margin = (trackHeight - thumb) / 2;

const offFills = { idle: colors.borderStrong, hovered: colors.borderStrongHover, pressed: colors.borderStrongPressed };
const onFills = { idle: colors.accent, hovered: colors.accentHover, pressed: colors.accentPressed };

/**
 * An on/off switch with its label to the right of it. It is a switch, not a button: no fill behind it, the hover and
 * pressed states show on the switch itself (a darker track), and the label is part of it, so pressing the label turns
 * it too. The thumb slides.
 */
export function Toggle({ label, value, onChange, size = 'default', hint }: Props) {
  const { height, hitSlop } = controlMetrics(size);
  const reduce = useReduceMotion();
  const [progress] = useState(() => new Animated.Value(value ? 1 : 0));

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
      style={[styles.row, { minHeight: height }]}
    >
      {(state) => {
        const current = interaction(state) ?? 'idle';
        return (
          <>
            <Animated.View
              style={[
                styles.track,
                { backgroundColor: progress.interpolate({ inputRange: [0, 1], outputRange: [offFills[current], onFills[current]] }) },
              ]}
            >
              <Animated.View
                style={[
                  styles.thumb,
                  { transform: [{ translateX: progress.interpolate({ inputRange: [0, 1], outputRange: [0, trackWidth - thumb - 2 * margin] }) }] },
                ]}
              />
            </Animated.View>
            <View style={styles.words}>
              <Text variant="bodyStrong" style={styles.label}>
                {label}
              </Text>
              {hint ? (
                <Text variant="hint" numberOfLines={1} style={styles.hint}>
                  {hint}
                </Text>
              ) : null}
            </View>
          </>
        );
      }}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  // Only as wide as its content, but never wider than the room it has, so a long hint is cut off instead of wrapping
  row: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', maxWidth: '100%', gap: spacing.m },
  track: { width: trackWidth, height: trackHeight, borderRadius: radius.pill, justifyContent: 'center', paddingHorizontal: margin },
  thumb: { width: thumb, height: thumb, borderRadius: thumb / 2, backgroundColor: colors.surface, ...shadow.thumb },
  words: { flexShrink: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.s },
  // The label keeps its line; it is the hint that gives way
  label: { flexShrink: 0 },
  hint: { flexShrink: 1 },
});

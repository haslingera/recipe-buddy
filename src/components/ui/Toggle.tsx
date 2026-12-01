import { useEffect, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, View } from 'react-native';

import { colors, motion, radius, shadow, spacing } from '@/theme';

import { useReduceMotion } from './Appear';
import { haptics } from './haptics';
import type { Icon } from './icons';
import { instantPress, interaction } from './interaction';
import { controlMetrics, type ControlSize } from './size';
import { Text } from './Text';

type Props = {
  label: string;
  value: boolean;
  onChange: (value: boolean) => void;
  /** small: as tall as a small button, e.g. beside a heading or a stepper. */
  size?: ControlSize;
  /** A line under the label in a quieter voice. Cut off with an ellipsis rather than moved to a new line. */
  hint?: string;
  /** A small icon in the thumb: muted while the switch is off, accent while it is on. */
  icon?: Icon;
  /**
   * Sets the switch in a container that spans the width it has, with the words on the left and the switch on the
   * right. The container's outer edge is the content's edge; it is pressable all over.
   */
  framed?: boolean;
};

const trackWidth = 48;
const trackHeight = 30;
const thumb = 24;
const margin = (trackHeight - thumb) / 2;
const iconSize = 14;

const offFills = { idle: colors.borderStrong, hovered: colors.borderStrongHover, pressed: colors.borderStrongPressed };
const onFills = { idle: colors.accent, hovered: colors.accentHover, pressed: colors.accentPressed };

/**
 * An on/off switch with its label to the right of it. It is a switch, not a button: no fill behind it, the hover and
 * pressed states show on the switch itself (a darker track), and the label is part of it, so pressing the label turns
 * it too. The thumb slides. With `framed` the switch goes to the right of its words, in a container.
 */
export function Toggle({ label, value, onChange, size = 'default', hint, icon: IconComponent, framed = false }: Props) {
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
      duration: motion.snap,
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
      style={[styles.row, framed ? styles.frame : { minHeight: height }]}
    >
      {(state) => {
        const current = interaction(state) ?? 'idle';
        const words = (
          <View style={[styles.words, framed && styles.wordsGrow]}>
            <Text variant="bodyStrong" numberOfLines={1}>
              {label}
            </Text>
            {hint ? (
              <Text variant="hint" numberOfLines={1}>
                {hint}
              </Text>
            ) : null}
          </View>
        );
        const track = (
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
            >
              {IconComponent ? (
                <>
                  <Animated.View style={{ opacity: progress.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }) }}>
                    <IconComponent size={iconSize} color={colors.muted} />
                  </Animated.View>
                  <Animated.View style={[styles.onIcon, { opacity: progress }]}>
                    <IconComponent size={iconSize} color={colors.accent} />
                  </Animated.View>
                </>
              ) : null}
            </Animated.View>
          </Animated.View>
        );
        return framed ? (
          <>
            {words}
            {track}
          </>
        ) : (
          <>
            {track}
            {words}
          </>
        );
      }}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  // Only as wide as its content, but never wider than the room it has, so a long hint is cut off instead of wrapping
  row: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', maxWidth: '100%', gap: spacing.m },
  frame: {
    alignSelf: 'stretch',
    paddingVertical: spacing.m,
    paddingHorizontal: spacing.l,
    borderRadius: radius.medium,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  track: { width: trackWidth, height: trackHeight, borderRadius: radius.pill, justifyContent: 'center', paddingHorizontal: margin },
  thumb: {
    width: thumb,
    height: thumb,
    borderRadius: thumb / 2,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadow.thumb,
  },
  // The same icon in the on color, over the one in the off color, so the two fade into each other
  onIcon: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  words: { flexShrink: 1 },
  // In the frame the words take what the switch leaves, which puts the switch on the right edge
  wordsGrow: { flexGrow: 1 },
});

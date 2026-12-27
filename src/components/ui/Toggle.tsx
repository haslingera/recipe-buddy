import { useEffect, useRef, useState } from 'react';
import { Easing, Platform, Pressable, StyleSheet, View } from 'react-native';

import { colors, motion, radius, spacing } from '@/theme';

import { useReduceMotion, useReduceMotionNow } from './Appear';
import { haptics } from './haptics';
import type { Icon } from './icons';
import { instantPress, interaction } from './interaction';
import { controlMetrics, type ControlSize } from './size';
import { Text } from './Text';
import { Animated } from './animated';
import { shadow } from './shadow';

type Props = {
  label: string;
  value: boolean;
  onChange: (value: boolean) => void;
  /** small: as tall as a small button, e.g. beside a heading or a stepper. */
  size?: ControlSize;
  /** A small icon in the thumb: muted while the switch is off, accent while it is on. */
  icon?: Icon;
};

const trackWidth = 48;
/** How tall the switch's track is, for lining something up with it. */
export const trackHeight = 30;
const thumb = 24;
const margin = (trackHeight - thumb) / 2;
const iconSize = 14;
const native = Platform.OS !== 'web';

const offFills = { idle: colors.borderStrong, hovered: colors.borderStrongHover, pressed: colors.borderStrongPressed };
// On is a state, so green (see the color roles in CLAUDE.md)
const onFills = { idle: colors.green, hovered: colors.greenHover, pressed: colors.greenPressed };

type TrackProps = { value: boolean; icon?: Icon; /** How the pointer is on it: a darker track. */ state?: keyof typeof offFills };

/** The switch itself, without a label or a press of its own: in a `Toggle`, and at the end of a `ListRow accessory="switch"`. */
export function SwitchTrack({ value, icon: IconComponent, state: current = 'idle' }: TrackProps) {
  const still = useReduceMotionNow();
  const reduce = useReduceMotion();
  const [progress] = useState(() => new Animated.Value(value ? 1 : 0));
  // The icon's tilt in degrees, played when the switch turns on or off
  const [tilt] = useState(() => new Animated.Value(0));
  const turnedOn = useRef(value);

  // Where the thumb is going (or is): a switch that just shows doesn't animate to where it already stands
  const target = useRef(value);
  useEffect(() => {
    // In a browser CSS moves it (`slides`)
    if (!native || target.current === value) return;
    target.current = value;
    if (still()) {
      progress.setValue(value ? 1 : 0);
      return;
    }
    const animation = Animated.timing(progress, {
      toValue: value ? 1 : 0,
      duration: motion.snap,
      easing: Easing.inOut(Easing.ease),
      useNativeDriver: native,
    });
    animation.start();
    return () => animation.stop();
  }, [value, still, progress]);

  useEffect(() => {
    const wasOn = turnedOn.current;
    turnedOn.current = value;
    if (value === wasOn || still() || !IconComponent) return;
    // Starts as the thumb moves: a tilt one way, a smaller one back, and upright again. Turning off tips the other way
    // first, so the two are told apart like a nod and a shake
    const way = value ? -1 : 1;
    const step = (toValue: number, duration: number) =>
      Animated.timing(tilt, { toValue: toValue * way, duration, easing: Easing.inOut(Easing.ease), useNativeDriver: native });
    const animation = Animated.sequence([Animated.delay(70), step(16, 108), step(-9, 126), step(0, 126)]);
    animation.start();
    return () => {
      // Pressed again mid-tilt: stop, and stand the icon upright, or it stays where it was stopped
      animation.stop();
      tilt.setValue(0);
    };
  }, [value, still, tilt, IconComponent]);

  // Between how it looks off (0) and on (1). In a browser a CSS transition, which goes on while the page is busy with what
  // the switch changed; on iOS and Android the native driver
  const slides = (style: (at: (off: number, on: number) => Animated.AnimatedInterpolation<number> | number) => object) =>
    native
      ? style((off, on) => progress.interpolate({ inputRange: [0, 1], outputRange: [off, on] }))
      : [style((off, on) => (value ? on : off)), reduce ? null : styles.slides];

  return (
    <View style={[styles.track, { backgroundColor: offFills[current] }]}>
      {/* The on color fades in over the off color: an opacity, which the native driver can move */}
      <Animated.View style={[styles.trackOn, { backgroundColor: onFills[current] }, slides((at) => ({ opacity: at(0, 1) }))]} />
      <Animated.View
        style={[
          styles.thumb,
          slides((at) => ({ transform: [{ translateX: at(0, trackWidth - thumb - 2 * margin) }] })),
        ]}
      >
        {IconComponent ? (
          <Animated.View style={[styles.icon, { transform: [{ rotate: tilt.interpolate({ inputRange: [-20, 20], outputRange: ['-20deg', '20deg'] }) }] }]}>
            <Animated.View style={slides((at) => ({ opacity: at(1, 0) }))}>
              <IconComponent size={iconSize} color={colors.muted} />
            </Animated.View>
            <Animated.View style={[styles.onIcon, slides((at) => ({ opacity: at(0, 1) }))]}>
              <IconComponent size={iconSize} color={colors.green} />
            </Animated.View>
          </Animated.View>
        ) : null}
      </Animated.View>
    </View>
  );
}

/**
 * An on/off switch with its label to the right of it. It is a switch, not a button: no fill behind it, the hover and
 * pressed states show on the switch itself (a darker track), and the label is part of it, so pressing the label turns
 * it too. The thumb slides, and an icon in it tips a little as the switch turns on or off.
 */
export function Toggle({ label, value, onChange, size = 'default', icon: IconComponent }: Props) {
  const { height, hitSlop } = controlMetrics(size);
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
        const words = (
          <View style={styles.words}>
            <Text variant="bodyStrong" numberOfLines={1}>
              {label}
            </Text>
          </View>
        );
        return (
          <>
            <SwitchTrack value={value} icon={IconComponent} state={current} />
            {words}
          </>
        );
      }}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  // Only as wide as its content, but never wider than the room it has, so a long label is cut off instead of wrapping
  row: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', maxWidth: '100%', gap: spacing.m },
  track: { width: trackWidth, height: trackHeight, borderRadius: radius.pill, justifyContent: 'center', paddingHorizontal: margin },
  trackOn: { ...StyleSheet.absoluteFill, borderRadius: radius.pill },
  thumb: {
    width: thumb,
    height: thumb,
    borderRadius: thumb / 2,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadow.thumb,
  },
  // Tips around a point low in the icon, like a hat on a head
  icon: { transformOrigin: '50% 80%' },
  // The same icon in the on color, over the one in the off color, so the two fade into each other
  onIcon: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  words: { flexShrink: 1 },
  slides: { transitionProperty: 'transform, opacity', transitionDuration: `${motion.snap}ms`, transitionTimingFunction: 'ease-in-out' } as object,
});

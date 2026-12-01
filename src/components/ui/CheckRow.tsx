import { useEffect, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text as NativeText, View } from 'react-native';

import { colors, fonts, motion, radius, spacing, textStyles } from '@/theme';

import { useReduceMotion } from './Appear';
import { haptics } from './haptics';
import { CheckDrawing } from './icons';
import { instantPress, interaction } from './interaction';
import { controlMetrics, type ControlSize } from './size';
import { fillStyle, useFills } from './surface';
import { Tappable } from './Tappable';

type Props = {
  /** Shown bold before the label, e.g. a quantity "400 g". */
  value?: string;
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  /** small: for a list that is read as much as it is ticked. As tall as a small button, with the same room around the mark on the left, above and below. */
  size?: ControlSize;
};

const AnimatedText = Animated.createAnimatedComponent(NativeText);

const mark = 24;
const checkSize = 20;
// The fill grows quickly and then settles; the line is drawn with an ease in and out
const growCurve = Easing.bezier(0.2, 0.7, 0.3, 1);
const drawCurve = Easing.bezier(0.45, 0, 0.25, 1);
// The check starts a little after the fill
const drawDelay = 80;
// The green with nothing of it, so a color fades between the two without a grey in between
const clear = 'rgba(62, 90, 59, 0)';

/**
 * A row to tick off: a round mark, then the text. The whole row is the checkbox. Ticking grows the mark's fill from its
 * middle, and a moment later the check is drawn as a line along its own stroke; the text steps back. Unticking is the
 * same in reverse, a little quicker. The text is crossed out and steps back to the muted color.
 */
export function CheckRow({ value, label, checked, onChange, size = 'default' }: Props) {
  const { height, hitSlop } = controlMetrics(size);
  const small = size === 'small';
  const fills = useFills();
  const reduce = useReduceMotion();
  const [fill] = useState(() => new Animated.Value(checked ? 1 : 0));
  const [draw] = useState(() => new Animated.Value(checked ? 1 : 0));
  // How much of the check is drawn. The line's dash is set from this, which an animated prop can't do on every platform
  const [drawn, setDrawn] = useState(checked ? 1 : 0);
  useEffect(() => {
    const id = draw.addListener(({ value }) => setDrawn(value));
    return () => draw.removeListener(id);
  }, [draw]);
  // The mark's room on the left, so a hover reaches as far past the mark as it does above and below it
  const room = small ? (height - mark) / 2 : Tappable.inset;

  useEffect(() => {
    if (reduce) {
      fill.setValue(checked ? 1 : 0);
      draw.setValue(checked ? 1 : 0);
      return;
    }
    // Ticking: the fill grows and the check follows a moment later. Unticking: both leave together, quickly
    const timing = (value: Animated.Value, delay: number, easing: (input: number) => number) =>
      Animated.timing(value, {
        toValue: checked ? 1 : 0,
        duration: checked ? motion.base : motion.back,
        delay: checked ? delay : 0,
        easing,
        useNativeDriver: false,
      });
    const animation = Animated.parallel([timing(fill, 0, growCurve), timing(draw, drawDelay, drawCurve)]);
    animation.start();
    return () => animation.stop();
  }, [checked, reduce, fill, draw]);

  // Dark while open, muted once ticked; the line comes with it. Solid colors, so nothing is see-through
  const color = fill.interpolate({ inputRange: [0, 1], outputRange: [colors.text, colors.muted] });
  const textStyle = [textStyles.body, styles.text, small && styles.smallText, { color }, checked && styles.crossed];

  return (
    <Pressable
      {...instantPress}
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      aria-checked={checked}
      onPress={() => {
        haptics.select();
        onChange(!checked);
      }}
      hitSlop={hitSlop}
      style={(state) => [
        styles.row,
        // A pill pulled back by its own padding, so the mark sits on the content's left edge (as in a Tappable row)
        { minHeight: height, paddingStart: room, marginStart: -room, paddingEnd: Tappable.inset, marginEnd: -Tappable.inset },
        fillStyle(interaction(state), fills),
      ]}
    >
      <Animated.View
        style={[
          styles.mark,
          {
            borderColor: fill.interpolate({ inputRange: [0, 1], outputRange: [colors.borderStrong, colors.green] }),
            // The growing fill is on top until it is full; then the mark itself is solid, with no hairline at the edge
            backgroundColor: fill.interpolate({ inputRange: [0, 0.98, 1], outputRange: [clear, clear, colors.green] }),
          },
        ]}
      >
        <Animated.View style={[styles.fill, { transform: [{ scale: fill }] }]} />
        {/* In a view of its own, so it is painted over the fill, which is positioned */}
        <View style={styles.check}>
          <CheckDrawing size={checkSize} color={colors.onAccent} progress={drawn} />
        </View>
      </Animated.View>
      <View style={styles.content}>
        <AnimatedText style={textStyle}>
          {value ? <AnimatedText style={[styles.value, small && styles.smallText, { color }]}>{`${value} `}</AnimatedText> : null}
          {label}
        </AnimatedText>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.m,
    paddingVertical: spacing.xs,
    borderRadius: radius.pill,
  },
  mark: {
    width: mark,
    height: mark,
    borderRadius: mark / 2,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  // The green, growing from the middle of the mark
  fill: { ...StyleSheet.absoluteFill, borderRadius: mark / 2, backgroundColor: colors.green },
  check: { width: checkSize, height: checkSize },
  content: { flex: 1 },
  text: { fontSize: 17, lineHeight: 24 },
  value: { fontFamily: fonts.bodySemiBold, fontSize: 17, lineHeight: 24 },
  // The size of the page's body text, so a list of these reads like the rest of the recipe
  smallText: { fontSize: 16, lineHeight: 23 },
  crossed: { textDecorationLine: 'line-through' },
});

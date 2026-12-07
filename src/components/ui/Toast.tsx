import { useEffect, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet, View } from 'react-native';

import { colors, controlHeight, floating as floatingSizes, motion, radius, shadow, spacing } from '@/theme';

import { useReduceMotion } from './Appear';
import { useFloatingLayout, type FloatingKind } from './floating';
import { CheckDrawing } from './icons';
import { Text } from './Text';

type Props = {
  visible: boolean;
  title: string;
  /** A quieter line under the title, e.g. what to do next. */
  text?: string;
  /** The page has the floating tab bar (`bar`) or the bar and an add button (`action`): the toast rises above them. */
  floating?: FloatingKind;
};

const native = Platform.OS !== 'web';
const curve = Easing.bezier(0.2, 0.7, 0.3, 1);
const drawCurve = Easing.bezier(0.45, 0, 0.25, 1);
// How far it rises into place
const rise = 24;
const disc = 36;
// The check is drawn a moment after the toast has come up
const drawDelay = 180;

/**
 * A short message that rises from the bottom of the window, stays a while and sinks away: a dark pill with a green disc
 * and a check drawn in it, a title and optionally a line under it. It tells what just happened ("6 ingredients copied")
 * and what to do next; it is not for errors and has nothing to press. The screen decides how long it is `visible`
 * (`motion.toast`). Place it in the screen's own view, after its content: it floats over everything at the bottom.
 */
export function Toast({ visible, title, text, floating }: Props) {
  const reduce = useReduceMotion();
  const layout = useFloatingLayout();
  const [shown] = useState(() => new Animated.Value(visible ? 1 : 0));
  const [line] = useState(() => new Animated.Value(visible ? 1 : 0));
  const [drawn, setDrawn] = useState(visible ? 1 : 0);
  // What was last said, kept while the toast sinks away
  const [kept, setKept] = useState({ title, text });
  if (visible && (kept.title !== title || kept.text !== text)) setKept({ title, text });
  // Taken off the screen once it has gone, so it never covers anything
  const [mounted, setMounted] = useState(visible);
  if (visible && !mounted) setMounted(true);
  // With nothing to animate, it is gone at once
  else if (!visible && mounted && reduce) setMounted(false);

  useEffect(() => {
    const id = line.addListener(({ value }) => setDrawn(value));
    return () => line.removeListener(id);
  }, [line]);

  useEffect(() => {
    if (reduce) {
      shown.setValue(visible ? 1 : 0);
      line.setValue(visible ? 1 : 0);
      return;
    }
    const arrive = visible;
    const animation = Animated.parallel([
      Animated.timing(shown, { toValue: arrive ? 1 : 0, duration: arrive ? motion.base : motion.back, easing: curve, useNativeDriver: native }),
      Animated.timing(line, { toValue: arrive ? 1 : 0, duration: arrive ? motion.base : motion.back, delay: arrive ? drawDelay : 0, easing: drawCurve, useNativeDriver: false }),
    ]);
    animation.start(({ finished }) => {
      if (finished && !arrive) setMounted(false);
    });
    return () => animation.stop();
  }, [visible, reduce, shown, line]);

  if (!mounted) return null;
  return (
    <View pointerEvents="none" style={[styles.place, floating && { bottom: layout.room() - spacing.xl + spacing.s + (floating === 'action' && layout.compact ? controlHeight + floatingSizes.gap : 0) }]}>
      <Animated.View
        accessibilityRole="alert"
        accessibilityLiveRegion="polite"
        style={[styles.toast, { opacity: shown, transform: [{ translateY: shown.interpolate({ inputRange: [0, 1], outputRange: [rise, 0] }) }] }]}
      >
        <View style={styles.disc}>
          <CheckDrawing size={20} color={colors.onAccent} progress={drawn} />
        </View>
        <View style={styles.texts}>
          <Text variant="bodyStrong" color={colors.onAccent}>
            {kept.title}
          </Text>
          {kept.text ? (
            <Text variant="hint" color={colors.border}>
              {kept.text}
            </Text>
          ) : null}
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  place: { position: 'absolute', start: 0, end: 0, bottom: spacing.xl, alignItems: 'center', paddingHorizontal: spacing.l },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.m,
    maxWidth: '100%',
    paddingVertical: spacing.m,
    paddingStart: spacing.m,
    paddingEnd: spacing.l + spacing.xs,
    borderRadius: radius.medium,
    backgroundColor: colors.text,
    ...shadow.raised,
  },
  disc: { width: disc, height: disc, borderRadius: disc / 2, backgroundColor: colors.green, alignItems: 'center', justifyContent: 'center' },
  texts: { flexShrink: 1 },
});

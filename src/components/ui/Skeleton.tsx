import { useEffect, useState } from 'react';
import { Easing, Platform, StyleSheet, View } from 'react-native';

import { colors, spacing } from '@/theme';

import { useReduceMotion } from './Appear';
import { Animated } from './animated';

type Props = {
  /** How many lines of text it stands in for; the last one is shorter, like the end of a paragraph. */
  lines?: number;
  /** Read out in place of the lines, e.g. "Translating…". */
  label: string;
};

const lineHeight = 14;
// One breath: from faint to a little stronger and back
const breath = 1400;

/**
 * Lines that stand in for text that is on its way, like a recipe's steps while they are translated. They breathe
 * softly (not with reduced motion) and are as tall as the body text's lines, so the text takes their place without
 * the page jumping much.
 */
export function Skeleton({ lines = 2, label }: Props) {
  const reduce = useReduceMotion();
  const [opacity] = useState(() => new Animated.Value(1));
  useEffect(() => {
    if (reduce) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 0.45, duration: breath / 2, easing: Easing.inOut(Easing.ease), useNativeDriver: Platform.OS !== 'web' }),
        Animated.timing(opacity, { toValue: 1, duration: breath / 2, easing: Easing.inOut(Easing.ease), useNativeDriver: Platform.OS !== 'web' }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [opacity, reduce]);

  return (
    <Animated.View style={[styles.block, { opacity }]} accessible accessibilityLabel={label} accessibilityRole="progressbar">
      {Array.from({ length: lines }, (_, index) => (
        <View key={index} style={[styles.line, index === lines - 1 && lines > 1 ? styles.last : null]} />
      ))}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  block: { gap: spacing.s, paddingVertical: (23 - lineHeight) / 2 },
  line: { height: lineHeight, borderRadius: lineHeight / 2, backgroundColor: colors.track, width: '100%' },
  last: { width: '62%' },
});

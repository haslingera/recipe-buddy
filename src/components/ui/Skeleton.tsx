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
  /** For hint text (14/19) rather than body text, like the nutrition sentence under the ingredients. */
  small?: boolean;
};

const lineHeight = 14;
// Hint text: lines 19 apart, so three bars are as tall as three lines of it
const smallLineHeight = 12;
// One breath: from faint to a little stronger and back
const breath = 1400;

/**
 * Lines that stand in for text that is on its way, like a recipe's steps while they are translated. They breathe
 * softly (not with reduced motion) and are as tall as the body text's lines, so the text takes their place without
 * the page jumping much.
 */
export function Skeleton({ lines = 2, label, small = false }: Props) {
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
    <Animated.View style={[styles.block, small ? styles.smallBlock : null, { opacity }]} accessible accessibilityLabel={label} accessibilityRole="progressbar">
      {Array.from({ length: lines }, (_, index) => (
        <View key={index} style={[styles.line, small ? styles.smallLine : null, index === lines - 1 && lines > 1 ? styles.last : null]} />
      ))}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  block: { gap: spacing.s, paddingVertical: (23 - lineHeight) / 2 },
  line: { height: lineHeight, borderRadius: lineHeight / 2, backgroundColor: colors.track, width: '100%' },
  smallBlock: { gap: 19 - smallLineHeight, paddingVertical: (19 - smallLineHeight) / 2 },
  smallLine: { height: smallLineHeight, borderRadius: smallLineHeight / 2 },
  last: { width: '62%' },
});

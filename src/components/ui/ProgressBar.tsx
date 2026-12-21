import { useEffect, useState } from 'react';
import { Easing, StyleSheet, View } from 'react-native';

import { colors, motion, radius } from '@/theme';

import { useReduceMotion } from './Appear';
import { Animated } from './animated';

type Props = {
  /** How far along, from 0 to 1. */
  value: number;
  /** What is in progress, for screen readers, e.g. "Importing recipes". */
  label: string;
};

/** How far a longer job has come (an import): an accent bar filling a light grey track, gliding to each new value. */
export function ProgressBar({ value, label }: Props) {
  const reduce = useReduceMotion();
  const share = Math.min(1, Math.max(0, value));
  const [fill] = useState(() => new Animated.Value(share));

  useEffect(() => {
    if (reduce) {
      fill.setValue(share);
      return;
    }
    // Width isn't animated by the native driver, so this runs in JavaScript everywhere
    const move = Animated.timing(fill, { toValue: share, duration: motion.base, easing: Easing.out(Easing.cubic), useNativeDriver: false });
    move.start();
    return () => move.stop();
  }, [share, reduce, fill]);

  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(share * 100) }}
      style={styles.track}
    >
      <Animated.View style={[styles.fill, { width: fill.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  track: { height: 8, borderRadius: radius.pill, backgroundColor: colors.track, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: radius.pill, backgroundColor: colors.accent },
});

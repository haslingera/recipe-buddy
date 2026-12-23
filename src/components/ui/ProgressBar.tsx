import { useEffect, useState } from 'react';
import { Easing, Platform, StyleSheet, View } from 'react-native';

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
  const [width, setWidth] = useState(0);
  const [fill] = useState(() => new Animated.Value(share));

  useEffect(() => {
    if (reduce) {
      fill.setValue(share);
      return;
    }
    // The bar slides rather than growing: the native driver can move it, so it glides on while the import keeps
    // JavaScript busy
    const move = Animated.timing(fill, { toValue: share, duration: motion.base, easing: Easing.out(Easing.cubic), useNativeDriver: Platform.OS !== 'web' });
    move.start();
    return () => move.stop();
  }, [share, reduce, fill]);

  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(share * 100) }}
      style={styles.track}
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
    >
      <Animated.View style={[styles.fill, width
            ? { transform: [{ translateX: fill.interpolate({ inputRange: [0, 1], outputRange: [-width, 0] }) }] }
            : // Until the track is measured, as wide as it is filled
              { width: `${share * 100}%` }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  track: { height: 8, borderRadius: radius.pill, backgroundColor: colors.track, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: radius.pill, backgroundColor: colors.accent },
});

import { useEffect, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet, View } from 'react-native';

import { motion } from '@/theme';

import { useReduceMotion } from './Appear';
import { CheckDrawing, type Icon } from './icons';

type Props = {
  icon: Icon;
  size: number;
  color: string;
  /** true: the icon shrinks away and a check is drawn in its place, landing with a small pop. false: the reverse. */
  confirmed: boolean;
};

const native = Platform.OS !== 'web';
const outCurve = Easing.bezier(0.2, 0.7, 0.3, 1);
const drawCurve = Easing.bezier(0.45, 0, 0.25, 1);
// The check lands a little bigger than it ends up
const popSize = 1.18;
const startSize = 0.5;

/**
 * An icon that is answered by a check, in the same place and the same color: the icon turns and shrinks away, then the
 * check is drawn as a line and lands with a small pop (a button that has just copied something). Goes back the same
 * way, a little quicker. Takes no room of its own beyond the icon's.
 */
export function ConfirmIcon({ icon: IconComponent, size, color, confirmed }: Props) {
  const reduce = useReduceMotion();
  const [swap] = useState(() => new Animated.Value(confirmed ? 1 : 0));
  const [pop] = useState(() => new Animated.Value(confirmed ? 1 : startSize));
  const [line] = useState(() => new Animated.Value(confirmed ? 1 : 0));
  // How much of the check is drawn, set from state because an animated SVG prop doesn't work on every platform
  const [drawn, setDrawn] = useState(confirmed ? 1 : 0);
  useEffect(() => {
    const id = line.addListener(({ value }) => setDrawn(value));
    return () => line.removeListener(id);
  }, [line]);

  useEffect(() => {
    if (reduce) {
      swap.setValue(confirmed ? 1 : 0);
      pop.setValue(confirmed ? 1 : startSize);
      line.setValue(confirmed ? 1 : 0);
      return;
    }
    const timing = (value: Animated.Value, toValue: number, duration: number, easing: (input: number) => number, delay = 0, useNativeDriver = native) =>
      Animated.timing(value, { toValue, duration, easing, delay, useNativeDriver });
    const animation = confirmed
      ? Animated.parallel([
          timing(swap, 1, motion.fast, outCurve),
          Animated.sequence([timing(pop, popSize, motion.base, outCurve, 60), timing(pop, 1, motion.snap, outCurve)]),
          timing(line, 1, motion.base, drawCurve, 80, false),
        ])
      : Animated.parallel([
          timing(swap, 0, motion.back, outCurve),
          timing(pop, startSize, motion.back, outCurve),
          timing(line, 0, motion.back, drawCurve, 0, false),
        ]);
    animation.start();
    return () => animation.stop();
  }, [confirmed, reduce, swap, pop, line]);

  return (
    <View style={{ width: size, height: size }}>
      <Animated.View
        style={[
          styles.layer,
          {
            opacity: swap.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }),
            transform: [
              { scale: swap.interpolate({ inputRange: [0, 1], outputRange: [1, startSize] }) },
              { rotate: swap.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '-12deg'] }) },
            ],
          },
        ]}
      >
        <IconComponent size={size} color={color} />
      </Animated.View>
      <Animated.View pointerEvents="none" style={[styles.layer, { opacity: swap, transform: [{ scale: pop }] }]}>
        <CheckDrawing size={size} color={color} progress={drawn} />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  layer: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
});

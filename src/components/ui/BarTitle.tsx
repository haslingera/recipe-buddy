import { useEffect, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet } from 'react-native';

import { motion } from '@/theme';

import { useReduceMotion } from './Appear';
import { Text } from './Text';

// How far the title rises while it fades in
const rise = 6;

type Props = {
  title: string;
  visible: boolean;
  /** Room before the title, to start it on the content's edge where that is further in than the bar's own place. */
  inset?: number;
};

/**
 * The small title in the navigation bar, on one line. It fades in and rises a little when it arrives, and sinks back
 * as it fades out.
 */
export function BarTitle({ title, visible, inset = 0 }: Props) {
  const reduce = useReduceMotion();
  const [opacity] = useState(() => new Animated.Value(visible ? 1 : 0));
  const [offset] = useState(() => new Animated.Value(visible ? 0 : rise));

  useEffect(() => {
    if (reduce) {
      opacity.setValue(visible ? 1 : 0);
      offset.setValue(0);
      return;
    }
    const timing = { duration: motion.fast, easing: Easing.out(Easing.cubic), useNativeDriver: Platform.OS !== 'web' };
    const animation = Animated.parallel([
      Animated.timing(opacity, { ...timing, toValue: visible ? 1 : 0 }),
      Animated.timing(offset, { ...timing, toValue: visible ? 0 : rise }),
    ]);
    animation.start();
    return () => animation.stop();
  }, [visible, reduce, opacity, offset]);

  return (
    <Animated.View
      // Hidden, it is not read out either: the large title in the content is there then
      aria-hidden={!visible}
      style={[styles.title, { marginStart: inset, opacity, transform: [{ translateY: offset }] }]}
    >
      <Text variant="barTitle" numberOfLines={1}>
        {title}
      </Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  title: { flexShrink: 1, minWidth: 0 },
});

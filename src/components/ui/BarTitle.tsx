import { useEffect, useState } from 'react';
import { Easing, Platform, StyleSheet, View } from 'react-native';

import { colors, motion } from '@/theme';

import { useReduceMotion } from './Appear';
import { CaretDownIcon } from './icons';
import { Tappable } from './Tappable';
import { Text } from './Text';
import { Animated } from './animated';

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

type ButtonProps = {
  title: string;
  /** Accessible name of what it opens, e.g. "Choose a collection". */
  label: string;
  onPress: () => void;
};

/**
 * A page's title in the navigation bar on a phone, as a button that opens a choice (a caret after it), like the
 * overview's collections. The bar title of `PageHeader`'s `titleMenu`.
 */
export function BarTitleButton({ title, label, onPress }: ButtonProps) {
  return (
    <Tappable label={`${title}, ${label}`} onPress={onPress} style={styles.button}>
      <View style={styles.row}>
        <Text variant="barTitle" numberOfLines={1} style={styles.text}>
          {title}
        </Text>
        <CaretDownIcon size={20} color={colors.muted} />
      </View>
    </Tappable>
  );
}

const styles = StyleSheet.create({
  title: { flexShrink: 1, minWidth: 0 },
  // The fill's room sits outside the text, so the title starts where a plain bar title would
  button: { marginHorizontal: -Tappable.inset, flexShrink: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  text: { flexShrink: 1 },
});

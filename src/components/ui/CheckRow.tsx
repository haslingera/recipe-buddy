import { useEffect, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet } from 'react-native';

import { colors, fonts, motion, radius, spacing } from '@/theme';

import { useReduceMotion } from './Appear';
import { haptics } from './haptics';
import { CheckIcon } from './icons';
import { instantPress, interaction } from './interaction';
import { controlMetrics, type ControlSize } from './size';
import { fillStyle, useFills } from './surface';
import { Tappable } from './Tappable';
import { Text } from './Text';

type Props = {
  /** Shown bold before the label, e.g. a quantity "400 g". */
  value?: string;
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  /** small: for a list that is read as much as it is ticked. As tall as a small button, with the same room around the mark on the left, above and below. */
  size?: ControlSize;
};

const mark = 24;
const unticked = 'rgba(62, 90, 59, 0)';

/**
 * A row to tick off: a round mark, then the text. The whole row is the checkbox. Ticking fills the mark and lets its
 * check come up, and the text steps back and is crossed out.
 */
export function CheckRow({ value, label, checked, onChange, size = 'default' }: Props) {
  const { height, hitSlop } = controlMetrics(size);
  const small = size === 'small';
  const fills = useFills();
  const reduce = useReduceMotion();
  const [progress] = useState(() => new Animated.Value(checked ? 1 : 0));
  // The mark's room on the left, so a hover reaches as far past the mark as it does above and below it
  const room = small ? (height - mark) / 2 : Tappable.inset;

  useEffect(() => {
    if (reduce) {
      progress.setValue(checked ? 1 : 0);
      return;
    }
    const animation = Animated.timing(progress, {
      toValue: checked ? 1 : 0,
      duration: motion.base,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    });
    animation.start();
    return () => animation.stop();
  }, [checked, reduce, progress]);

  const textStyle = [styles.text, small && styles.smallText, checked && styles.crossed];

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
            backgroundColor: progress.interpolate({ inputRange: [0, 1], outputRange: [unticked, colors.green] }),
            borderColor: progress.interpolate({ inputRange: [0, 1], outputRange: [colors.borderStrong, colors.green] }),
          },
        ]}
      >
        <Animated.View
          style={{ opacity: progress, transform: [{ scale: progress.interpolate({ inputRange: [0, 1], outputRange: [0.5, 1] }) }] }}
        >
          <CheckIcon size={20} color={colors.onAccent} />
        </Animated.View>
      </Animated.View>
      <Animated.View style={[styles.content, { opacity: progress.interpolate({ inputRange: [0, 1], outputRange: [1, 0.5] }) }]}>
        <Text style={textStyle}>
          {value ? <Text style={[styles.value, small && styles.smallText, checked && styles.crossed]}>{`${value} `}</Text> : null}
          {label}
        </Text>
      </Animated.View>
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
  },
  content: { flex: 1 },
  text: { fontSize: 17, lineHeight: 24 },
  value: { fontFamily: fonts.bodySemiBold, fontSize: 17, lineHeight: 24 },
  // The size of the page's body text, so a list of these reads like the rest of the recipe
  smallText: { fontSize: 16, lineHeight: 23 },
  crossed: { textDecorationLine: 'line-through' },
});

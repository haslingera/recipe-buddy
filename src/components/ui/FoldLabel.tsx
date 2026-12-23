import { useEffect, useState } from 'react';
import { Easing, Platform, Pressable, StyleSheet, View } from 'react-native';

import { colors, motion, spacing } from '@/theme';

import { useReduceMotion } from './Appear';
import { withTap } from './haptics';
import { CaretRightIcon } from './icons';
import { instantPress, interaction } from './interaction';
import { fillStyle, useFills } from './surface';
import { Text } from './Text';
import { Animated } from './animated';

type Props = {
  /** The section's name, e.g. "Recently ticked off". Pressing it folds too. */
  label: string;
  open: boolean;
  onToggle: () => void;
};

/**
 * A section's name that folds the section under it away, quietly: folding is secondary, so it reads as the name, not
 * as an action. A muted caret (right while folded, turning down as it opens) in the column of a `CheckRow`'s box, then
 * the name in the muted hint style. Caret and name are one button, but only the caret shows it: its round mark takes
 * the hover, pressed and focus, the name stays as it is.
 */
export function FoldLabel({ label, open, onToggle }: Props) {
  const fills = useFills();
  const reduce = useReduceMotion();
  const [turn] = useState(() => new Animated.Value(open ? 1 : 0));
  useEffect(() => {
    if (reduce) {
      turn.setValue(open ? 1 : 0);
      return;
    }
    const change = Animated.timing(turn, { toValue: open ? 1 : 0, duration: motion.fast, easing: Easing.out(Easing.cubic), useNativeDriver: Platform.OS !== 'web' });
    change.start();
    return () => change.stop();
  }, [open, reduce, turn]);
  const rotate = turn.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '90deg'] });

  return (
    <Pressable
      {...instantPress}
      {...markFocusRing}
      accessibilityRole="button"
      accessibilityLabel={label}
      aria-expanded={open}
      onPress={withTap(onToggle)}
      hitSlop={{ top: (markSize - lineHeight) / 2, bottom: (markSize - lineHeight) / 2 }}
      style={styles.press}
    >
      {(state) => {
        const current = interaction(state);
        return (
          <>
            <View style={[styles.mark, fillStyle(current, fills)]} {...focusMark}>
              <Animated.View style={{ transform: [{ rotate }] }}>
                <CaretRightIcon size={18} color={current ? colors.text : colors.muted} />
              </Animated.View>
            </View>
            <Text variant="hint">{label}</Text>
          </>
        );
      }}
    </Pressable>
  );
}

// The round mark round the caret: centered on a `CheckRow`'s 24px box, reaching 6px past it on each side
const box = 24;
const markSize = 36;
const lineHeight = 19;
/** The ring goes round the caret's mark, not the whole button (`WebStyles`: data-focus-ring="mark"). */
const markFocusRing = Platform.OS === 'web' ? ({ dataSet: { focusRing: 'mark' } } as object) : {};
const focusMark = Platform.OS === 'web' ? ({ dataSet: { focusMark: 'true' } } as object) : {};

const styles = StyleSheet.create({
  press: { flexDirection: 'row', alignItems: 'center', gap: spacing.m - (markSize - box) / 2, marginStart: -(markSize - box) / 2 },
  mark: { width: markSize, height: markSize, borderRadius: markSize / 2, alignItems: 'center', justifyContent: 'center' },
});

import { useNavigation } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Easing, Platform } from 'react-native';

import { motion, pagePadding, pageWidth, spacing } from '@/theme';

import { useReduceMotion } from './Appear';
import { Button } from './Button';
import { useTitlePassed } from './CollapsingTitle';
import type { Icon } from './icons';
import { Animated } from './animated';
import { useWindowWidth } from './useCompact';

type Props = {
  label: string;
  onPress: () => void;
  icon?: Icon;
  /** The keyboard shortcut shown in it ("⌘ Enter"). */
  hint?: string;
  busy?: boolean;
};

// How far it rises while it fades in, as the bar's small title does (`BarTitle`)
const rise = 6;

/**
 * From 640px: a small copy of the button on the title's line (a page's add button, a form's Save) on the navigation
 * bar's right, once the large title has scrolled out of view, so it stays in reach. It fades in rising from 6px below,
 * like the small title, and sinks back as it fades out (`motion.fast`, easing out; reduced motion jumps). It ends on the
 * content's right edge (on iOS and Android less the bar's own 16 at its edge). The button on the title's line stays part
 * of the page. Call it from inside the page's scroll context (`Screen`, or the overview's `wrap`).
 */
export function useBarCopy({ label, onPress, icon, hint, busy }: Props, on = true) {
  const navigation = useNavigation();
  const passed = useTitlePassed() && on;
  const reduce = useReduceMotion();
  const width = useWindowWidth();
  const [opacity] = useState(() => new Animated.Value(0));
  const [offset] = useState(() => new Animated.Value(rise));

  // Set only when something about it changes, not on every keystroke in a form
  const press = useRef(onPress);
  useEffect(() => {
    press.current = onPress;
  });

  useEffect(() => {
    if (reduce) {
      opacity.setValue(passed ? 1 : 0);
      offset.setValue(0);
      return;
    }
    const timing = { duration: motion.fast, easing: Easing.out(Easing.cubic), useNativeDriver: Platform.OS !== 'web' };
    const animation = Animated.parallel([
      Animated.timing(opacity, { ...timing, toValue: passed ? 1 : 0 }),
      Animated.timing(offset, { ...timing, toValue: passed ? 0 : rise }),
    ]);
    animation.start();
    return () => animation.stop();
  }, [passed, reduce, opacity, offset]);

  // The content is a centered column on a wide window: the button ends on its right edge
  const right = Math.max(0, (width - pageWidth) / 2) + pagePadding;
  const barEnd = Platform.OS === 'web' ? right : Math.max(0, right - spacing.l);

  useEffect(() => {
    if (!on) return;
    navigation.setOptions({
      headerRight: () => (
        <Animated.View
          pointerEvents={passed ? 'box-none' : 'none'}
          aria-hidden={!passed}
          style={{ marginEnd: barEnd, opacity, transform: [{ translateY: offset }] }}
        >
          <Button fit size="small" icon={icon} label={label} hint={hint} onPress={() => press.current()} busy={busy} disabled={busy || !passed} />
        </Animated.View>
      ),
    });
  }, [navigation, on, passed, barEnd, label, hint, busy, icon, opacity, offset]);
  useEffect(() => (on ? () => navigation.setOptions({ headerRight: undefined }) : undefined), [navigation, on]);
}

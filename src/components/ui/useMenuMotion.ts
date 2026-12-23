import Reanimated, { cancelAnimation, Easing, useAnimatedStyle, useDerivedValue, useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { motion } from '@/theme';

import { menuMotion } from './menuCard';

const openCurve = Easing.bezier(...menuMotion.openCurve);
const closeCurve = Easing.bezier(...menuMotion.closeCurve);

/** The view the card and its rows are, taking the styles of `useMenuMotion`. */
export const MenuMotionView = Reanimated.View;

/**
 * How a `MenuPopup` moves (see there). One progress value on the UI thread (Reanimated) drives all of it: the height is
 * a layout prop, which React Native's own `Animated` can only move on the JS thread, and this way the height, the fade
 * and the rows stay in step. The web has its own (`useMenuMotion.web.ts`), as Reanimated is a lot to load there.
 */
export function useMenuMotion(above: boolean) {
  const full = useSharedValue(0);
  const progress = useSharedValue(0);
  const shown = useSharedValue(1);

  // Until the rows have been measured nothing has a height of its own: the layout squeezes them into whatever height the
  // card has, so in a card of 0 they measured nothing but their padding, and the menu stayed a strip. From then on the
  // card, its clip and the rows (which keep their full height) all get theirs here: left to React, the clip only followed
  // the card once the page had rendered again, by when the unfolding was over and the card had just been full height
  const unfolded = useDerivedValue(() =>
    full.value ? full.value * (menuMotion.startHeight + (1 - menuMotion.startHeight) * progress.value) : undefined,
  );
  const cardStyle = useAnimatedStyle(() => ({
    height: unfolded.value,
    opacity: progress.value * shown.value,
  }));
  const clipStyle = useAnimatedStyle(() => ({ height: unfolded.value }));
  const rowsStyle = useAnimatedStyle(() => ({
    height: full.value || undefined,
    opacity: menuMotion.startRows + (1 - menuMotion.startRows) * progress.value,
    transform: [{ translateY: (above ? menuMotion.rowShift : -menuMotion.rowShift) * (1 - progress.value) }],
  }));

  return {
    cardStyle,
    clipStyle,
    rowsStyle,
    /** Folded and unseen, whatever was playing. */
    fold: () => {
      cancelAnimation(shown);
      progress.set(0);
      full.set(0);
    },
    setHeight: (height: number) => full.set(height),
    unfold: (still: boolean) => {
      shown.set(1);
      progress.set(still ? 1 : withTiming(1, { duration: menuMotion.openTime, easing: openCurve }));
    },
    /** Fades out where it is, then folds and tells `gone`; not if it is opened again meanwhile. */
    fade: (gone: () => void) => {
      shown.set(
        withTiming(0, { duration: motion.quick, easing: closeCurve }, (finished) => {
          if (!finished) return;
          // Gone: the next opening starts folded, whatever happens in between
          progress.set(0);
          full.set(0);
          scheduleOnRN(gone);
        }),
      );
    },
  };
}

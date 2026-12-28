import { Easing } from 'react-native';

import { staysIn } from '@/lib/tabsAway';
import { motion } from '@/theme';

import { Animated } from './animated';
import { tabsAwayCurve, tabsAwayDrop, tabsAwayParts, type TabsMover } from './tabsPlace';

// iOS and Android: the native driver works out where the tabs are, from the page's scroll itself, in the same frame

/** Where the page is scrolled as the tabs begin to sink. */
const start = new Animated.Value(staysIn);
/** How much of the way down counts: 1, and on its way to 0 while they come back without the page scrolling. */
const part = new Animated.Value(1);
const easing = Easing.bezier(...tabsAwayCurve);
/** `start` while a knob holds them away, wherever the page is. */
const heldOut = -1e6;

// Told apart, as an animation stopped for the next one still reports that it ended
let playing = 0;
let settled: ((finished: boolean, start: number) => void) | null = null;

export const tabsMover: TabsMover = {
  setPage() {},
  scrolled() {},
  setStart: (at) => start.setValue(at),
  jumpTo(at, held) {
    playing += 1;
    start.setValue(held ? heldOut : at);
    part.setValue(held === 'half' ? 0.5 : 1);
  },
  settle(from, to, page, done) {
    const mine = ++playing;
    settled = done;
    Animated.timing(start, { toValue: page - to, duration: motion.base, easing, useNativeDriver: true }).start(() => {
      if (mine === playing) done(true, page - to);
    });
  },
  stop() {
    // The animation reports its end at once, without saying where it was: that is asked of the native side, and comes
    // a moment later
    const mine = ++playing;
    start.stopAnimation((value) => {
      if (mine === playing) settled?.(false, value);
    });
  },
  bringBack(done) {
    const mine = ++playing;
    Animated.timing(part, { toValue: 0, duration: motion.slow, easing, useNativeDriver: true }).start(({ finished }) => {
      if (finished && mine === playing) done();
    });
  },
};

/** The scroll of the page in front, on the native side: how far it is scrolled, and what it has left to scroll. */
type PageScroll = { offset: Animated.Value; left: Animated.AnimatedInterpolation<number> };

/**
 * How far a `TabsAwayView` has moved. The tabs and the sheet's end go `further` than what is docked (`tabsAwayAt`).
 * Over the page's last pixels they are part of its end: never further down than it has left to scroll, so they come up
 * from under the window with the page.
 */
export function tabsAwayMove(further: number, { offset, left }: PageScroll) {
  const down = Animated.subtract(offset, start).interpolate({ inputRange: [0, tabsAwayDrop], outputRange: [0, 1], extrapolate: 'clamp' });
  const moved = Animated.multiply(down, part).interpolate(tabsAwayParts(further));
  // The lesser of the two: less what it is over
  const over = Animated.subtract(moved, left.interpolate(atLeastNone));
  return Animated.subtract(moved, over.interpolate(atLeastNone));
}

const atLeastNone = { inputRange: [0, 1], outputRange: [0, 1], extrapolateLeft: 'clamp', extrapolateRight: 'extend' } as const;

/** On the web only: the native driver moves the views here. */
export function registerTabsView(_element: unknown, _further: number): (() => void) | undefined {
  return undefined;
}

import { useEffect, useState, type ReactNode } from 'react';
import { Dimensions, Easing, PanResponder, Platform, StyleSheet, View } from 'react-native';

import { colors, motion } from '@/theme';

import { useReduceMotionNow } from './Appear';
import { checkRowReach } from './CheckRow';
import { haptics } from './haptics';
import { TrashIcon } from './icons';
import type { ControlSize } from './size';
import { Animated } from './animated';

type Props = {
  children: ReactNode;
  /** The size of the `CheckRow` in it: the shape behind it and the held grey reach as far past the content as the row. */
  size?: ControlSize;
  /** Called once the row has slid off: the screen takes it away (and its room closes, `Presence`) and offers Undo. */
  onRemove: () => void;
  /** The accessible action that does the same, e.g. "Remove" (a swipe is never the only way). */
  removeLabel: string;
  /** Off while the row is being written in, so the text can be selected. */
  enabled?: boolean;
  /** Shows it held at a fixed place, for the atlas and the catalog: uncovered short of the threshold, or past it. */
  preview?: 'held' | 'ready';
  /** Counts up to nudge the row: it shakes 3px right, 3px left and back (250 ms), saying "this one is here already". */
  nudge?: number;
};

// How far a finger moves sideways before it is a swipe and not a tap or a scroll, and how much more sideways than down
const claim = 8;
const sideways = 1.5;
// Past this share of the row's width, letting go removes it; a quick flick does too
const threshold = 1 / 3;
const flick = -0.5;
// The bin fades in over the first part of the way
const binIn = 48;
// A drag that starts this near the screen's right edge is the system's back gesture, not a swipe
const edge = 24;
// The threshold's change: quick to arrive, settling softly
const snap = Easing.bezier(0.2, 0.9, 0.3, 1);

// What the last touch on the web was: a mouse drags to select text, it doesn't swipe (it has the cross on hover)
let lastPointer = 'touch';
if (Platform.OS === 'web' && typeof window !== 'undefined') {
  window.addEventListener(
    'pointerdown',
    (event) => {
      lastPointer = event.pointerType;
    },
    true,
  );
}
const binGrow = 1.08;
const binSize = 22;
const native = Platform.OS !== 'web';

/**
 * The gesture of one row, made once and kept: what it keeps between its events (the row's width, whether it is past the
 * threshold, where the finger was when the swipe was claimed, the newest handler) lives in this closure, so a render in
 * the middle of a swipe can't replace or reset it.
 */
function createSwipe(dx: Animated.Value, ready: Animated.Value, gone: Animated.Value, end: number, setHeld: (held: boolean) => void) {
  let width = 0;
  let past = false;
  // The row follows the finger from where the swipe was claimed, so it doesn't jump by that distance
  let from = 0;
  let still = () => false;
  let onRemove = () => {};

  const setReady = (on: boolean) => {
    if (on === past) return;
    past = on;
    if (on) haptics.tap();
    else haptics.select();
    if (still()) ready.setValue(on ? 1 : 0);
    else Animated.timing(ready, { toValue: on ? 1 : 0, duration: motion.quick, easing: snap, useNativeDriver: native }).start();
  };

  // Once the page has had time to close the row's room, a row that is still (or again) there comes back into place
  const settle = () =>
    setTimeout(() => {
      dx.setValue(0);
      gone.setValue(0);
      ready.setValue(0);
    }, motion.base + motion.quick);
  const remove = () => {
    if (still()) {
      onRemove();
      settle();
      return;
    }
    Animated.parallel([
      Animated.timing(dx, { toValue: -width * 1.1 - end, duration: motion.fast, easing: Easing.in(Easing.quad), useNativeDriver: native }),
      Animated.timing(gone, { toValue: 1, duration: motion.fast, easing: Easing.in(Easing.quad), useNativeDriver: native }),
    ]).start(() => {
      onRemove();
      settle();
    });
  };

  const responder = PanResponder.create({
    onMoveShouldSetPanResponderCapture: (_, gesture) =>
      // Not before the row has been measured: its threshold would be nothing
      width > 0 &&
      lastPointer !== 'mouse' &&
      gesture.x0 < Dimensions.get('window').width - edge &&
      Math.abs(gesture.dx) > claim && Math.abs(gesture.dx) > sideways * Math.abs(gesture.dy) && gesture.dx < 0,
    onPanResponderGrant: (_, gesture) => {
      from = gesture.dx;
      setHeld(true);
      // Handed to the native driver before the finger moves the row, so already the first swipe goes straight to the view
      // instead of through a render per move (only now, as every row of a list has one)
      if (native) Animated.timing(dx, { toValue: 0, duration: 0, useNativeDriver: true }).start();
    },
    onPanResponderMove: (_, gesture) => {
      const moved = Math.min(0, gesture.dx - from);
      dx.setValue(moved);
      setReady(-moved > width * threshold);
    },
    onPanResponderRelease: (_, gesture) => {
      setHeld(false);
      if (past || gesture.vx < flick) {
        past = false;
        remove();
        return;
      }
      Animated.timing(dx, { toValue: 0, duration: still() ? 0 : motion.back, easing: Easing.out(Easing.cubic), useNativeDriver: native }).start();
    },
    onPanResponderTerminate: () => {
      setHeld(false);
      past = false;
      ready.setValue(0);
      Animated.timing(dx, { toValue: 0, duration: still() ? 0 : motion.back, useNativeDriver: native }).start();
    },
    // Once it is a swipe, a scroll doesn't take it back
    onPanResponderTerminationRequest: () => false,
  });

  return {
    handlers: responder.panHandlers,
    measure: (next: number) => {
      width = next;
    },
    update: (next: { still: () => boolean; onRemove: () => void }) => {
      still = next.still;
      onRemove = next.onRemove;
    },
  };
}

/**
 * A row that is removed by swiping it to the left. Behind it is a rounded shape in the pressed grey, with the bin in
 * the middle of the part the row has uncovered; the row turns the hover grey while it is held. Past a third of its
 * width the bin grows a little and the phone gives a light tick (a lighter one back under it): letting go then slides
 * the row off (`motion.fast`, easing in) while the shape stretches across and fades, and `onRemove` is called. Short of
 * it, the row springs back (`motion.back`). The threshold's change runs on one value (90ms), so the drag never makes
 * the bin jump. With reduced motion it goes at once.
 */
export function SwipeAway({ children, size = 'small', onRemove, removeLabel, enabled = true, preview, nudge = 0 }: Props) {
  const still = useReduceMotionNow();
  const { start, end, corners } = checkRowReach(size);
  // A preview stands still a little short of a third of a phone's row, or past it
  const [dx] = useState(() => new Animated.Value(preview === 'ready' ? -150 : preview === 'held' ? -84 : 0));
  const [ready] = useState(() => new Animated.Value(preview === 'ready' ? 1 : 0));
  const [gone] = useState(() => new Animated.Value(0));
  const [held, setHeld] = useState(!!preview);
  const [swipe] = useState(() => createSwipe(dx, ready, gone, checkRowReach(size).end, setHeld));
  useEffect(() => {
    swipe.update({ still, onRemove });
  }, [swipe, still, onRemove]);
  useEffect(() => {
    if (!nudge || still()) return;
    const to = (toValue: number, duration: number) => Animated.timing(dx, { toValue, duration, easing: Easing.inOut(Easing.quad), useNativeDriver: native });
    const shake = Animated.sequence([to(3, 60), to(-3, 110), to(0, 80)]);
    shake.start();
    return () => shake.stop();
  }, [nudge, still, dx]);

  const uncovered = Animated.multiply(dx, -1);
  const shown = uncovered.interpolate({ inputRange: [0, binIn], outputRange: [0, 1], extrapolate: 'clamp' });
  return (
    <View
      accessibilityActions={[{ name: 'remove', label: removeLabel }]}
      onAccessibilityAction={(event) => {
        if (event.nativeEvent.actionName === 'remove') onRemove();
      }}
      onLayout={(event) => {
        swipe.measure(event.nativeEvent.layout.width);
      }}
      {...(enabled ? swipe.handlers : {})}
      // A browser scrolls the page up and down itself; sideways is the swipe's
      {...(Platform.OS === 'web' ? ({ style: { touchAction: 'pan-y' } } as object) : {})}
    >
      {/* The shape behind the row, with the bin in the middle of what the row has uncovered */}
      <Animated.View
        pointerEvents="none"
        // Only there while the row has moved: a row fading as a whole mustn't show grey through it (Android)
        style={[styles.shape, { start: -start, end: -end, borderRadius: corners }, { opacity: Animated.multiply(uncovered.interpolate({ inputRange: [0, 1], outputRange: [0, 1], extrapolate: 'clamp' }), gone.interpolate({ inputRange: [0, 1], outputRange: [1, 0] })) }]}
      >
        <Animated.View style={[styles.bin, { opacity: shown, transform: [{ translateX: Animated.multiply(dx, 0.5) }] }]}>
          <Animated.View
            style={{
              transform: [
                {
                  scale: Animated.multiply(
                    shown.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1] }),
                    ready.interpolate({ inputRange: [0, 1], outputRange: [1, binGrow] }),
                  ),
                },
              ],
            }}
          >
            <TrashIcon size={binSize} color={colors.danger} />
          </Animated.View>
        </Animated.View>
      </Animated.View>
      <Animated.View style={[styles.row, { marginStart: -start, marginEnd: -end, paddingStart: start, paddingEnd: end, borderRadius: corners }, held && styles.held, { transform: [{ translateX: dx }] }]}>{children}</Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  shape: {
    ...StyleSheet.absoluteFill,
    backgroundColor: colors.pressedFill,
    overflow: 'hidden',
  },
  // Centred on the row's end, and moved by half of what is uncovered: the middle of that part, without laying it out again
  bin: { position: 'absolute', top: 0, bottom: 0, end: -binSize / 2, width: binSize, alignItems: 'center', justifyContent: 'center' },
  // The row covers the shape where it still is; held, it takes the hover grey with its own rounded ends
  row: { backgroundColor: colors.background },
  held: { backgroundColor: colors.hoverFill },
});

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Modal, Pressable, StyleSheet, View, type LayoutChangeEvent, type StyleProp, type ViewStyle } from 'react-native';
import Reanimated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { motion } from '@/theme';

import { useReduceMotion } from './Appear';
import { menuCard } from './menuCard';

/** Where the card sits in the window: under its trigger (`top`) or above it (`bottom`), from its left or right edge. */
export type MenuPlace = { top?: number; bottom?: number; left?: number; right?: number; minWidth?: number };

type Props = {
  /** Where it opens; `null` closes it (it plays its way out first). */
  place: MenuPlace | null;
  onClose: () => void;
  /** Accessible name of the invisible backdrop, which closes the card when tapped. */
  closeLabel: string;
  /**
   * Told as the card comes on screen and once it has left it, its fade out included, before the browser paints. For a
   * trigger that stays lit meanwhile. Pass a stable function.
   */
  onShownChange?: (shown: boolean) => void;
  /** For the card's content, e.g. its least width. */
  style?: StyleProp<ViewStyle>;
  /** What the card is to a screen reader: a list of actions (default), or a panel with controls of its own. */
  role?: 'menu' | 'dialog';
  /** Accessible name of a `dialog`. */
  label?: string;
  children: ReactNode;
};

/** How tall the card starts, as a share of its height: it only unfolds the rest, so it is quick. */
const startHeight = 0.8;
/** How visible its rows start: never fully transparent, the card's own fade carries them in. */
const startRows = 0.4;
/** How far its rows start towards the trigger. */
const rowShift = 4;
/** Opening: one move for the card's height and opacity and its rows. */
const openTime = 170;
const openCurve = Easing.bezier(0.2, 0.8, 0.2, 1);
const closeCurve = Easing.bezier(0.4, 0, 1, 1);

/**
 * The card a `Menu`, a `Select` and the overview's filters open over the page (`docs/mocks/menu-unfold.html`). It unfolds: it grows from 80%
 * of its height to all of it, away from its trigger, while it fades in, and its rows fade from 40% and move 4px, all
 * in one move (170ms, easing out). It goes by fading where it is (`motion.quick`, easing in). With reduced motion it
 * simply shows and goes.
 *
 * One progress value on the UI thread (Reanimated) drives all of it: the height is a layout prop, which React
 * Native's own `Animated` can only move on the JS thread, and this way the height, the fade and the rows stay in step.
 * The card is two layers: its white shape with the hairline and the shadow behind, and a clip of the same shape in
 * front holding the rows (iOS doesn't draw the shadow of a view that clips its content).
 */
export function MenuPopup({ place, onClose, closeLabel, onShownChange, style, role = 'menu', label, children }: Props) {
  const reduce = useReduceMotion();
  // The last place stays while the card plays its way out, so it fades where it was
  const [kept, setKept] = useState<MenuPlace | null>(place);
  const open = place !== null;
  if (place && place !== kept) setKept(place);
  // Each opening lays the rows out afresh (`key`), so the card is measured again even when it opens while still going
  const [lastOpen, setLastOpen] = useState(open);
  const [openings, setOpenings] = useState(0);
  // Whether this opening has its height yet: until then its rows lay themselves out at their own height
  const [measured, setMeasured] = useState(false);
  if (open !== lastOpen) {
    setLastOpen(open);
    if (open) {
      setOpenings(openings + 1);
      setMeasured(false);
    }
  }
  const full = useSharedValue(0);
  const progress = useSharedValue(0);
  const shown = useSharedValue(1);
  const above = kept?.bottom !== undefined;
  // Nothing to play out before it has ever opened: a closed menu on every row of a list starts no animation
  const everOpened = useRef(false);
  // An opening that waits for its height, to start the moment it has it
  const waiting = useRef(false);

  // As it opens, before its rows are laid out: whatever was playing stops (a fade out, when it opens again while still
  // going), and the card waits folded and unseen (progress 0) for its height
  useLayoutEffect(() => {
    if (!open) return;
    everOpened.current = true;
    waiting.current = true;
    cancelAnimation(shown);
    progress.set(0);
  }, [open, progress, shown]);

  useEffect(() => {
    if (open || !everOpened.current) return;
    waiting.current = false;
    // With reduced motion it is gone at once (below); otherwise it fades where it is, then leaves the screen
    if (reduce) {
      progress.set(0);
      return;
    }
    shown.set(withTiming(0, { duration: motion.quick, easing: closeCurve }, (finished) => {
      if (!finished) return;
      // Gone: the next opening starts folded, whatever happens in between
      progress.set(0);
      scheduleOnRN(setKept, null);
    }));
  }, [open, reduce, progress, shown]);

  // Its height, on each layout of its rows; the first of an opening starts the unfolding right there, without waiting
  // for React to render again
  function measure(event: LayoutChangeEvent) {
    full.set(event.nativeEvent.layout.height);
    if (!open || !waiting.current) return;
    waiting.current = false;
    shown.set(1);
    progress.set(reduce ? 1 : withTiming(1, { duration: openTime, easing: openCurve }));
    setMeasured(true);
  }

  const cardStyle = useAnimatedStyle(() => ({
    height: full.value * (startHeight + (1 - startHeight) * progress.value),
    opacity: progress.value * shown.value,
  }));
  const rowsStyle = useAnimatedStyle(() => ({
    opacity: startRows + (1 - startRows) * progress.value,
    transform: [{ translateY: (above ? rowShift : -rowShift) * (1 - progress.value) }],
  }));

  const onScreen = kept !== null && (open || !reduce);
  useLayoutEffect(() => {
    if (!onScreen || !onShownChange) return;
    onShownChange(true);
    return () => onShownChange(false);
  }, [onScreen, onShownChange]);

  if (!kept || !onScreen) return null;
  const { minWidth, ...position } = kept;

  return (
    <Modal visible transparent animationType="none" onRequestClose={onClose}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={closeLabel}
        onPress={onClose}
        disabled={!open}
        style={StyleSheet.absoluteFill}
      />
      <Reanimated.View
        role={role}
        accessibilityLabel={label}
        pointerEvents={open ? 'auto' : 'none'}
        style={[styles.card, position, cardStyle]}
      >
        <View style={menuCard.shape} />
        {/* Opening above its trigger, the card grows upwards: the rows keep to its bottom edge */}
        <View style={[menuCard.clip, measured && styles.fill, above && styles.fromBottom]}>
          <Reanimated.View key={openings} onLayout={measure} style={[menuCard.content, minWidth !== undefined && { minWidth }, style, rowsStyle]}>
            {children}
          </Reanimated.View>
        </View>
      </Reanimated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  card: { position: 'absolute' },
  fill: { flex: 1 },
  fromBottom: { justifyContent: 'flex-end' },
});

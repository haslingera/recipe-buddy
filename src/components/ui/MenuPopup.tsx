import { useEffect, useState, type ReactNode } from 'react';
import { Modal, Pressable, StyleSheet, View, type LayoutChangeEvent, type StyleProp, type ViewStyle } from 'react-native';
import Reanimated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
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
  /** For the card's content, e.g. its least width. */
  style?: StyleProp<ViewStyle>;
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
 * The card a `Menu` and a `Select` open over the page (`docs/mocks/menu-unfold.html`). It unfolds: it grows from 80%
 * of its height to all of it, away from its trigger, while it fades in, and its rows fade from 40% and move 4px, all
 * in one move (170ms, easing out). It goes by fading where it is (`motion.quick`, easing in). With reduced motion it
 * simply shows and goes.
 *
 * One progress value on the UI thread (Reanimated) drives all of it: the height is a layout prop, which React
 * Native's own `Animated` can only move on the JS thread, and this way the height, the fade and the rows stay in step.
 * The card is two layers: its white shape with the hairline and the shadow behind, and a clip of the same shape in
 * front holding the rows (iOS doesn't draw the shadow of a view that clips its content).
 */
export function MenuPopup({ place, onClose, closeLabel, style, children }: Props) {
  const reduce = useReduceMotion();
  // The last place stays while the card plays its way out, so it fades where it was
  const [kept, setKept] = useState<MenuPlace | null>(place);
  const open = place !== null;
  if (place && place !== kept) setKept(place);
  // Each opening lays the rows out afresh (`key`), so the card is measured again even when it opens while still going
  const [lastOpen, setLastOpen] = useState(open);
  const [openings, setOpenings] = useState(0);
  // Whether this opening has its height yet. Until then the card is unseen (its progress is 0 after it was first
  // shown, and its fade 0 after it went), and its rows lay themselves out at their own height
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

  useEffect(() => {
    if (open) {
      if (!measured) return;
      shown.value = 1;
      progress.value = 0;
      progress.value = reduce ? 1 : withTiming(1, { duration: openTime, easing: openCurve });
      return;
    }
    // With reduced motion it is gone at once (below); otherwise it fades where it is, then leaves the screen
    if (reduce) {
      progress.value = 0;
      return;
    }
    shown.value = withTiming(0, { duration: motion.quick, easing: closeCurve }, (finished) => {
      if (finished) scheduleOnRN(setKept, null);
    });
  }, [open, measured, reduce, progress, shown]);

  function measure(event: LayoutChangeEvent) {
    full.value = event.nativeEvent.layout.height;
    if (open && !measured) setMeasured(true);
  }

  const cardStyle = useAnimatedStyle(() => ({
    height: full.value * (startHeight + (1 - startHeight) * progress.value),
    opacity: progress.value * shown.value,
  }));
  const rowsStyle = useAnimatedStyle(() => ({
    opacity: startRows + (1 - startRows) * progress.value,
    transform: [{ translateY: (above ? rowShift : -rowShift) * (1 - progress.value) }],
  }));

  if (!kept || (reduce && !open)) return null;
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
        accessibilityRole="menu"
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

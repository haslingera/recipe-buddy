import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Modal, Pressable, StyleSheet, View, type LayoutChangeEvent, type StyleProp, type ViewStyle } from 'react-native';

import { useReduceMotion } from './Appear';
import { menuCard } from './menuCard';
import { MenuMotionView, useMenuMotion } from './useMenuMotion';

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
  children: ReactNode;
};

/**
 * The card a `Menu` and a `Select` open over the page (`docs/mocks/menu-unfold.html`). It unfolds: it grows from 80%
 * of its height to all of it, away from its trigger, while it fades in, and its rows fade from 40% and move 4px, all
 * in one move (170ms, easing out). It goes by fading where it is (`motion.quick`, easing in). With reduced motion it
 * simply shows and goes.
 *
 * How it moves is `useMenuMotion`, on the UI thread on iOS and Android. The card is two layers: its white shape with the
 * hairline and the shadow behind, and a clip of the same shape in front holding the rows (iOS doesn't draw the shadow of
 * a view that clips its content).
 */
export function MenuPopup(props: Props) {
  // Every row of a list has a menu, and hardly any is ever opened: until then there is nothing of it, not even its motion
  const [used, setUsed] = useState(false);
  if (props.place && !used) setUsed(true);
  return used ? <UsedPopup {...props} /> : null;
}

function UsedPopup({ place, onClose, closeLabel, onShownChange, style, children }: Props) {
  const reduce = useReduceMotion();
  // The last place stays while the card plays its way out, so it fades where it was
  const [kept, setKept] = useState<MenuPlace | null>(place);
  const open = place !== null;
  if (place && place !== kept) setKept(place);
  // Each opening lays the rows out afresh (`key`), so the card is measured again even when it opens while still going
  const [lastOpen, setLastOpen] = useState(open);
  const [openings, setOpenings] = useState(0);
  // How tall this opening's rows are: until it is known they lay themselves out at their own height, from then on they
  // keep it, or the card would squeeze them on iOS and Android while it is still unfolding
  const [height, setHeight] = useState<number | null>(null);
  if (open !== lastOpen) {
    setLastOpen(open);
    if (open) {
      setOpenings(openings + 1);
      setHeight(null);
    }
  }
  const above = kept?.bottom !== undefined;
  const moves = useMenuMotion(above);
  // The newest, for the effects that play it
  const play = useRef(moves);
  useLayoutEffect(() => {
    play.current = moves;
  });
  // An opening that waits for its height, to start the moment it has it
  const waiting = useRef(false);

  // As it opens, before its rows are laid out: whatever was playing stops (a fade out, when it opens again while still
  // going), and the card waits folded and unseen (progress 0) for its height
  useLayoutEffect(() => {
    if (!open) return;
    waiting.current = true;
    play.current.fold();
  }, [open]);

  useEffect(() => {
    if (open) return;
    waiting.current = false;
    // With reduced motion it is gone at once (below); otherwise it fades where it is, then leaves the screen
    if (reduce) play.current.fold();
    else play.current.fade(() => setKept(null));
  }, [open, reduce]);

  // Its height, from the first layout of its rows, which starts the unfolding right there, without waiting for React to
  // render again
  function measure(event: LayoutChangeEvent) {
    if (!open || !waiting.current) return;
    waiting.current = false;
    moves.setHeight(event.nativeEvent.layout.height);
    moves.unfold(reduce);
    setHeight(event.nativeEvent.layout.height);
  }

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
      <MenuMotionView
        accessibilityRole="menu"
        pointerEvents={open ? 'auto' : 'none'}
        style={[styles.card, position, moves.cardStyle]}
      >
        <View style={menuCard.shape} />
        {/* Opening above its trigger, the card grows upwards: the rows keep to its bottom edge */}
        <View style={[menuCard.clip, height !== null && styles.fill, above && styles.fromBottom]}>
          <MenuMotionView key={openings} onLayout={measure} style={[menuCard.content, minWidth !== undefined && { minWidth }, style, height !== null && { height }, moves.rowsStyle]}>
            {children}
          </MenuMotionView>
        </View>
      </MenuMotionView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  card: { position: 'absolute' },
  fill: { flex: 1 },
  fromBottom: { justifyContent: 'flex-end' },
});

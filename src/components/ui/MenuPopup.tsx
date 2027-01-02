import { useLayoutEffect, type ReactNode } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { menuCard } from './menuCard';

/**
 * Where the card sits in the window: from `top` down (under its trigger) or ending at `above` (over it), both measured
 * from the window's top, and from its left or right edge. `room` is the most its rows may take; more of them scroll.
 */
export type MenuPlace = { top?: number; above?: number; left?: number; right?: number; minWidth?: number; room: number };

type Props = {
  /** Where it opens; `null` closes it. */
  place: MenuPlace | null;
  onClose: () => void;
  /** Accessible name of the invisible backdrop, which closes the card when tapped. */
  closeLabel: string;
  /**
   * Told as the card comes on screen and as it leaves it, before the browser paints. For a trigger that stays lit
   * meanwhile. Pass a stable function.
   */
  onShownChange?: (shown: boolean) => void;
  /** For the card's content, e.g. its least width. */
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
};

/**
 * The card a `Menu` and a `Select` open over the page. It is simply there and simply gone, without any motion: it is
 * opened often, and nobody should wait for it.
 *
 * The card is two layers: its white shape with the hairline and the shadow behind, and a clip of the same shape in front
 * holding the rows (iOS doesn't draw the shadow of a view that clips its content).
 */
export function MenuPopup({ place, onClose, closeLabel, onShownChange, style, children }: Props) {
  const open = place !== null;
  useLayoutEffect(() => {
    if (!open || !onShownChange) return;
    onShownChange(true);
    return () => onShownChange(false);
  }, [open, onShownChange]);

  if (!place) return null;
  const { minWidth, above, room, ...position } = place;

  return (
    <Modal visible transparent animationType="none" onRequestClose={onClose}>
      <Pressable accessibilityRole="button" accessibilityLabel={closeLabel} onPress={onClose} style={StyleSheet.absoluteFill} />
      {/* Ends where a card over its trigger does, so that card is placed from the window's top too: on Android the
          window's bottom isn't where this layer's is when one of them leaves out the system's bar */}
      <View style={[styles.layer, above === undefined ? styles.whole : { height: above }]}>
        <View accessibilityRole="menu" style={[styles.card, position, above !== undefined && styles.atEnd]}>
          <View style={menuCard.shape} />
          <View style={menuCard.clip}>
            <View style={[menuCard.content, minWidth !== undefined && { minWidth }, style]}>
              <ScrollView style={[styles.rows, { maxHeight: room }]} bounces={false}>
                {children}
              </ScrollView>
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  layer: { position: 'absolute', top: 0, left: 0, right: 0, pointerEvents: 'box-none' },
  whole: { bottom: 0 },
  card: { position: 'absolute' },
  atEnd: { bottom: 0 },
  rows: { flexGrow: 0 },
});

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Easing, Modal, Platform, Pressable, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';

import { motion } from '@/theme';

import { Animated } from './animated';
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
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
};

/** How much smaller the card starts, growing out of the corner nearest its trigger. */
const startScale = 0.94;
/** How far it starts towards its trigger. */
const startShift = 6;
const useNative = Platform.OS !== 'web';

/**
 * The card a `Menu` and a `Select` open over the page. It grows out of the corner nearest its trigger while it fades
 * in (`motion.fast`, easing out), so it reads as coming from the button pressed, and fades back out quicker
 * (`motion.quick`), as nobody should wait for something going away. With reduced motion it simply shows and goes.
 */
export function MenuPopup({ place, onClose, closeLabel, style, children }: Props) {
  const reduce = useReduceMotion();
  const [shown] = useState(() => new Animated.Value(0));
  // The last place stays while the card plays its way out, so it fades where it was
  const [kept, setKept] = useState<MenuPlace | null>(place);
  const open = place !== null;
  if (place && place !== kept) setKept(place);
  // Not animated to where it already is: closed before it ever opened
  const opened = useRef(false);

  useEffect(() => {
    if (!open && !opened.current) return;
    opened.current = true;
    if (reduce) {
      shown.setValue(open ? 1 : 0);
      return;
    }
    const animation = Animated.timing(shown, {
      toValue: open ? 1 : 0,
      duration: open ? motion.fast : motion.quick,
      easing: open ? Easing.bezier(0.2, 0.8, 0.2, 1) : Easing.bezier(0.4, 0, 1, 1),
      useNativeDriver: useNative,
    });
    animation.start(({ finished }) => {
      if (finished && !open) setKept(null);
    });
    return () => animation.stop();
  }, [open, reduce, shown]);

  // With reduced motion it goes at once, nothing to play
  if (!kept || (reduce && !open)) return null;
  const above = kept.bottom !== undefined;
  const fromRight = kept.right !== undefined && kept.left === undefined;
  const origin = `${fromRight ? 'right' : 'left'} ${above ? 'bottom' : 'top'}`;

  return (
    <Modal visible transparent animationType="none" onRequestClose={onClose}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={closeLabel}
        onPress={onClose}
        disabled={!open}
        style={StyleSheet.absoluteFill}
      />
      <Animated.View
        accessibilityRole="menu"
        pointerEvents={open ? 'auto' : 'none'}
        style={[
          menuCard.card,
          style,
          kept,
          {
            transformOrigin: origin,
            opacity: shown,
            transform: [
              { translateY: shown.interpolate({ inputRange: [0, 1], outputRange: [above ? startShift : -startShift, 0] }) },
              { scale: shown.interpolate({ inputRange: [0, 1], outputRange: [startScale, 1] }) },
            ],
          },
        ]}
      >
        {children}
      </Animated.View>
    </Modal>
  );
}

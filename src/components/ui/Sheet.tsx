import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { Animated, Easing, Keyboard, KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { colors, motion, radius, shadow, spacing } from '@/theme';

import { useReduceMotion } from './Appear';

type Props = {
  children: ReactNode;
  onClose: () => void;
  /** Accessible name of the dimmed backdrop, which closes the sheet when tapped. */
  closeLabel: string;
};

/** Set by `SheetPresence` while its sheet is going: the sheet plays its way out, then calls it. */
const Leaving = createContext<(() => void) | null>(null);

/** How far a sheet rises while it fades in (and sinks while it fades out): part of the way, not from off the screen. */
const sheetRise = 96;
const cardRise = 16;
const useNative = Platform.OS !== 'web';

/**
 * Content on top of the screen: a sheet from the bottom on a phone, a centered card on a wide screen. It comes in by
 * rising part of the way while it fades in, over a backdrop that fades in with it, and goes the same way back, a
 * little quicker. Put it inside `SheetPresence` (where the page decides whether it shows), so it can still play its
 * way out once the page has closed it.
 */
export function Sheet({ children, onClose, closeLabel }: Props) {
  const { width, height } = useWindowDimensions();
  const sheet = width < 600;
  const reduce = useReduceMotion();
  const left = useContext(Leaving);
  const leaving = left !== null;
  const [shown] = useState(() => new Animated.Value(0));

  useEffect(() => {
    // The keyboard goes down together with the sheet, not after it
    if (leaving) Keyboard.dismiss();
    if (reduce) {
      shown.setValue(leaving ? 0 : 1);
      if (leaving) left?.();
      return;
    }
    const animation = Animated.timing(shown, {
      toValue: leaving ? 0 : 1,
      // Out a little quicker than in; in eases out, so it settles softly, out eases in, so it leaves with intent
      duration: leaving ? motion.back : motion.sheet,
      easing: leaving ? Easing.bezier(0.4, 0, 1, 1) : Easing.bezier(0.2, 0.8, 0.2, 1),
      useNativeDriver: useNative,
    });
    animation.start(({ finished }) => {
      if (finished && leaving) left?.();
    });
    return () => animation.stop();
  }, [leaving, left, reduce, shown]);

  const rise = sheet ? sheetRise : cardRise;
  return (
    <Modal visible transparent animationType="none" statusBarTranslucent navigationBarTranslucent onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior="padding"
        pointerEvents={leaving ? 'none' : 'auto'}
        style={[styles.container, sheet ? styles.bottom : styles.center]}
      >
        <Animated.View style={[styles.backdrop, { opacity: shown }]}>
          <Pressable accessibilityRole="button" accessibilityLabel={closeLabel} onPress={onClose} style={StyleSheet.absoluteFill} />
        </Animated.View>
        <Animated.View
          style={[
            sheet ? styles.sheetWrap : styles.cardWrap,
            {
              // Visible over the first part of the way, so it is there while it still moves
              opacity: shown.interpolate({ inputRange: [0, 0.6, 1], outputRange: [0, 1, 1] }),
              transform: [
                { translateY: shown.interpolate({ inputRange: [0, 1], outputRange: [rise, 0] }) },
                ...(sheet ? [] : [{ scale: shown.interpolate({ inputRange: [0, 1], outputRange: [0.97, 1] }) }]),
              ],
            },
          ]}
        >
          {/* Never taller than most of the screen; content that can get longer scrolls in a view of its own */}
          <View style={[styles.panel, sheet ? styles.sheet : styles.card, { maxHeight: height * 0.85 }]}>{children}</View>
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

/**
 * Where a page shows a sheet: `{open ? <Sheet …/> : null}` inside it. Once the page takes the sheet away, the last one
 * stays a moment longer, as it was, while it plays its way out.
 */
export function SheetPresence({ children }: { children: ReactNode }) {
  const open = children !== null && children !== undefined && children !== false;
  const [last, setLast] = useState<ReactNode>(open ? children : null);
  // Keeps the sheet as it was last shown (React's way of remembering something from an earlier render)
  if (open && children !== last) setLast(children);
  const [done] = useState(() => () => setLast(null));
  const leaving = !open && last !== null;
  // In case nothing in it plays its way out
  useEffect(() => {
    if (!leaving) return;
    const timer = setTimeout(done, motion.sheet * 3);
    return () => clearTimeout(timer);
  }, [leaving, done]);
  return <Leaving.Provider value={leaving ? done : null}>{open ? children : last}</Leaving.Provider>;
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  bottom: { justifyContent: 'flex-end' },
  center: { justifyContent: 'center', alignItems: 'center' },
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: colors.scrim },
  sheetWrap: { width: '100%' },
  // As wide as the window to center the card, so it must let clicks beside the card through to the backdrop
  cardWrap: { width: '100%', alignItems: 'center', pointerEvents: 'box-none' },
  panel: { backgroundColor: colors.surface, padding: spacing.xl, gap: spacing.l, ...shadow.raised },
  sheet: { borderTopLeftRadius: radius.large, borderTopRightRadius: radius.large },
  card: { width: '100%', maxWidth: 440, borderRadius: radius.large },
});

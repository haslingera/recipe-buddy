import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import {
  Easing,
  Keyboard,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  useWindowDimensions,
  View,
  type GestureResponderEvent,
} from 'react-native';
// Moves with the keyboard as it moves (React Native's own jumps on Android, before or after the keyboard)
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';

import { colors, motion, radius, shadow, spacing } from '@/theme';

import { useReduceMotion } from './Appear';
import { useSheetUp } from './floating';
import { PageScrollContext } from './scrollContext';
import { Animated } from './animated';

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
/** How far down a swipe on a sheet's top has to go to close it (or a quick flick). */
const swipeToClose = 48;
/** How long a sheet from the bottom waits for the tab bar to start going. */
const sheetAfterBar = 80;

/** The small bar at the top of everything that comes up from the bottom: it says it can be swiped back down. */
export function SheetHandle() {
  return <View style={styles.handle} />;
}

/**
 * A finger dragging the top of a panel down: the panel follows it (`drag`), and far or fast enough closes it. Plain
 * responder props, spread on the part that can be dragged.
 */
export function useSwipeDown(onClose: () => void) {
  const [drag] = useState(() => new Animated.Value(0));
  const start = useRef<{ y: number; time: number } | null>(null);
  const handlers = {
    // Where the press started (a finger or a mouse): it only takes over once the press moves down from there
    onStartShouldSetResponder: (event: GestureResponderEvent) => {
      start.current = { y: event.nativeEvent.pageY, time: Date.now() };
      return false;
    },
    onMoveShouldSetResponder: (event: GestureResponderEvent) => !!start.current && event.nativeEvent.pageY - start.current.y > 6,
    onResponderMove: (event: GestureResponderEvent) => {
      if (start.current) drag.setValue(Math.max(0, event.nativeEvent.pageY - start.current.y));
    },
    onResponderRelease: (event: GestureResponderEvent) => {
      const from = start.current;
      start.current = null;
      if (!from) return;
      const distance = event.nativeEvent.pageY - from.y;
      if (distance > swipeToClose || distance / Math.max(1, Date.now() - from.time) > 0.5) onClose();
      else Animated.timing(drag, { toValue: 0, duration: motion.fast, useNativeDriver: useNative }).start();
    },
    onResponderTerminate: () => {
      start.current = null;
      drag.setValue(0);
    },
  };
  return { drag, handlers };
}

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
  // A sheet from the bottom has a handle at its top, and swiping it down closes the sheet
  const swipe = useSwipeDown(onClose);
  // The tab bar slides away first and comes back as the sheet goes, as if they changed places
  useSheetUp(sheet && !leaving);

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
      // Coming up from the bottom, it lets the tab bar leave first
      delay: leaving || !sheet ? 0 : sheetAfterBar,
      easing: leaving ? Easing.bezier(0.4, 0, 1, 1) : Easing.bezier(0.2, 0.8, 0.2, 1),
      useNativeDriver: useNative,
    });
    animation.start(({ finished }) => {
      if (finished && leaving) left?.();
    });
    return () => animation.stop();
  }, [leaving, left, reduce, shown, sheet]);

  const rise = sheet ? sheetRise : cardRise;
  return (
    <Modal visible transparent animationType="none" statusBarTranslucent navigationBarTranslucent onRequestClose={onClose}>
      {/* Above the page, not in it: what is in the sheet doesn't scroll the page behind it */}
      <PageScrollContext.Provider value={null}>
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
                  { translateY: Animated.add(shown.interpolate({ inputRange: [0, 1], outputRange: [rise, 0] }), sheet ? swipe.drag : 0) },
                  ...(sheet ? [] : [{ scale: shown.interpolate({ inputRange: [0, 1], outputRange: [0.97, 1] }) }]),
                ],
              },
            ]}
          >
            {/* Never taller than most of the screen; content that can get longer scrolls in a view of its own */}
            <View style={[styles.panel, sheet ? styles.sheet : styles.card, { maxHeight: height * 0.85 }]}>
              {children}
              {sheet ? (
                // Over the top of the sheet, so the handle takes no room from what is in it
                <View style={styles.swipeZone} {...swipe.handlers}>
                  <SheetHandle />
                </View>
              ) : null}
            </View>
          </Animated.View>
        </KeyboardAvoidingView>
      </PageScrollContext.Provider>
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
  // Room at the top for the handle
  sheet: { borderTopLeftRadius: radius.large, borderTopRightRadius: radius.large, paddingTop: spacing.xl + spacing.xs },
  swipeZone: { position: 'absolute', top: 0, left: 0, right: 0, height: spacing.xl + spacing.xs },
  handle: { alignSelf: 'center', width: 36, height: 4, borderRadius: 2, backgroundColor: colors.borderStrong, marginTop: spacing.s },
  card: { width: '100%', maxWidth: 440, borderRadius: radius.large },
});

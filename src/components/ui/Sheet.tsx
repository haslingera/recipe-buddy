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
import { useSafeAreaInsets } from 'react-native-safe-area-context';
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
  /**
   * As tall as it can be, for something the person works in (a web page to log in to): on a phone it reaches 52px
   * under the status bar, as a card from 600px it is 560 wide and 88% of the window high. The content fills it
   * (give the part that grows `flex: 1`) and brings its own space at the sides; swiping down works on the sheet's head
   * (the top 96px), so what scrolls inside keeps its own swipes.
   */
  tall?: boolean;
  /**
   * For a sheet that can fill the screen and has a field to write in: with the keyboard up it gets smaller instead of
   * reaching over the top of the screen. The part that gives way (a list) needs `flexShrink: 1`.
   */
  shrinks?: boolean;
  /** Starts with something other than a heading (a list), which has no room of its own above it. */
  untitled?: boolean;
};

/** Set by `SheetPresence` while its sheet is going: the sheet plays its way out, then calls it. */
const Leaving = createContext<(() => void) | null>(null);

/** How far a sheet rises while it fades in (and sinks while it fades out): part of the way, not from off the screen. */
const sheetRise = 96;
const cardRise = 16;
const useNative = Platform.OS !== 'web';
/** How far down a swipe on a sheet's top has to go to close it (or a quick flick). */
const swipeToClose = 48;
/** How far under the top of the window a tall sheet starts on a phone, and how high a tall card is. */
const tallGap = 52;
const tallCard = 0.88;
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
export function Sheet({ children, onClose, closeLabel, tall = false, shrinks = false, untitled = false }: Props) {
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
  const insets = useSafeAreaInsets();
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
              tall && (sheet ? [styles.tallWrap, { marginTop: insets.top + tallGap }] : { height: height * tallCard }),
              shrinks && [styles.shrinks, sheet && { marginTop: insets.top + spacing.s }],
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
            <View style={[styles.panel, sheet ? styles.sheet : styles.card, untitled && !sheet && styles.untitledCard, tall ? styles.tall : { maxHeight: height * 0.85 }, tall && !sheet && styles.tallCard, shrinks && styles.shrinks]}>
              {children}
              {sheet ? (
                // Over the top of the sheet, so the handle takes no room from what is in it
                <View style={[styles.swipeZone, tall && styles.tallSwipeZone]} {...swipe.handlers}>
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
  // A heading's line has 8px of its own above the letters: with them the card has the same room at its top as at its sides
  card: { paddingTop: spacing.l, width: '100%', maxWidth: 440, borderRadius: radius.large },
  untitledCard: { paddingTop: spacing.xl },
  // A tall sheet fills the room above the keyboard; the content brings its own space at the sides
  tallWrap: { flex: 1 },
  tall: { flex: 1, paddingHorizontal: 0 },
  shrinks: { flexShrink: 1 },
  tallCard: { maxWidth: 560, paddingTop: spacing.xl + spacing.xs },
  tallSwipeZone: { height: 96 },
});

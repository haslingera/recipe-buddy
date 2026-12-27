import { useCallback, createContext, useContext, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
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
import { KeyboardAvoidingView } from './keyboard';

import { colors, motion, radius, spacing, textStyles } from '@/theme';

import { useReduceMotion } from './Appear';
import { fadingShadow } from './fadingShadow';
import { useSheetUp } from './floating';
import { ArrivalContext, type Arrival } from './Presence';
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
  /**
   * For a sheet whose content changes while it is open (an answer arriving, a line opening): as a card it hangs from a
   * fixed place near the top of the window and only its lower edge moves. A centered card would shift as a whole.
   */
  steady?: boolean;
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
/** How far a press may move before the sheet moves with it. */
const slack = 6;
/** A flick: how fast the finger has to be as it lets go (px/ms), over the last moments of its way (ms). */
const flickSpeed = 0.5;
const flickOver = 80;
/** A sheet let go of on its way down leaves at the finger's speed, within these times (ms). */
const flungIn = { least: 120, most: motion.back };
/** How long a sheet that has left waits for the page to take it away; one that is still wanted then comes back. */
const pagePatience = 600;
/** How far under the top of the window a tall sheet starts on a phone, and how high a tall card is. */
const tallGap = 52;
const tallCard = 0.88;
/** Where a steady card hangs from, and how high it gets: as much room under it as above. */
const steadyTop = 0.1;
const steadyCard = 1 - 2 * steadyTop;
/** In case the system never says the sheet's window is up, it comes in anyway. */
const windowPatience = 600;

/**
 * The sheet's move as CSS transitions, for a browser (`WebStyles`): it plays them beside the page's scripts, so the
 * sheet stays smooth while the page is busy. They move `translate` and `scale`, which leaves `transform` to a finger
 * dragging the sheet. The fade takes the part of the time in which the move is over its first 60% (coming) and its last
 * (going), as `shown` does on iOS and Android.
 */
export const sheetTransitions = {
  sheetRise,
  cardRise,
  cardScale: 0.97,
  comes: [0.2, 0.8, 0.2, 1],
  goes: [0.4, 0, 1, 1],
  fadeIn: Math.round(motion.sheet * 0.17),
  fadeOut: Math.round(motion.back * 0.44),
} as const;

type Move = 'below' | 'up' | 'leaving';
/** Marks a view as one of the sheet's moving parts for the browser; nothing on iOS and Android. */
const webMove = (part: 'backdrop' | 'sheet' | 'card', move: Move, still: boolean, flung = false) =>
  Platform.OS === 'web' ? ({ dataSet: { sheetPart: part, sheetMove: move, ...(still ? { sheetStill: '' } : null), ...(flung ? { sheetFlung: '' } : null) } } as object) : {};

// The sheets there are, by the order they came in: the ones up and the ones on their way out. When one takes another's
// place, the page stays as dark as it is. In a browser the one going keeps its backdrop until it is gone, and the new
// one's is there in that moment. On iOS and Android each sheet is a window of its own, and one closing as the other's
// backdrop came let the page flash bright for a frame or two: there the two backdrops cross over once the new window
// is up, which adds up to the same dark, and only then does the old one close. One value moves both (the new one's): two
// animations drifted apart when a frame came late, which showed as a flash
let lastSheet = 0;
const sheetsUp = new Set<number>();
const sheetsGoing = new Set<number>();
/** How long two sheets' backdrops take to cross over (ms): as long as the new one rises, so a late frame hardly shows. */
const handOver = motion.sheet;
// Only once the new one has risen and its keyboard is up: while its window is busy its frames come late, and the page
// flickered. Until then the old one's backdrop keeps the page dark, unseen under the new sheet
const handOverAfter = 2 * motion.sheet;
// Those whose window is really up (iOS and Android open it a few frames after the sheet has come), each with what its
// backdrop's opacity goes by, and whether that is all there
const sheetsReady = new Map<number, { dim: Animated.Value; covers: boolean }>();
const readyOver = (id: number) => [...sheetsReady].find(([other]) => other > id)?.[1];
const swapListeners = new Set<() => void>();
const subscribeSwaps = (listener: () => void) => {
  swapListeners.add(listener);
  return () => {
    swapListeners.delete(listener);
  };
};

/**
 * `replaced`: it is going and a newer one has come. `waits`: it has come and an older one is still going. `takenOver`:
 * the newer one's window is up and takes over the backdrop, `over` being its opacity. `covered`: it has. `covers` is for
 * the newer one to say so.
 */
function useSheetSwap(leaving: boolean, ready: boolean, dim: Animated.Value) {
  const [id] = useState(() => (lastSheet += 1));
  // Before the browser paints, so both know of each other in the frame the swap starts and ends
  useLayoutEffect(() => {
    const sheets = leaving ? sheetsGoing : sheetsUp;
    sheets.add(id);
    swapListeners.forEach((listener) => listener());
    return () => {
      sheets.delete(id);
      swapListeners.forEach((listener) => listener());
    };
  }, [id, leaving]);
  useLayoutEffect(() => {
    if (leaving || !ready) return;
    sheetsReady.set(id, { dim, covers: false });
    swapListeners.forEach((listener) => listener());
    return () => {
      sheetsReady.delete(id);
      swapListeners.forEach((listener) => listener());
    };
  }, [id, leaving, ready, dim]);
  const over = useSyncExternalStore(subscribeSwaps, () => (leaving ? (readyOver(id)?.dim ?? null) : null), () => null);
  const covered = useSyncExternalStore(subscribeSwaps, () => leaving && Boolean(readyOver(id)?.covers), () => false);
  const covers = useCallback(() => {
    const own = sheetsReady.get(id);
    if (own) own.covers = true;
    swapListeners.forEach((listener) => listener());
  }, [id]);
  const swapping = useSyncExternalStore(
    subscribeSwaps,
    () => (leaving ? [...sheetsUp].some((other) => other > id) : [...sheetsGoing].some((other) => other < id)),
    () => false,
  );
  return { replaced: leaving && swapping, waits: !leaving && swapping, over, covered, covers };
}

/** The small bar at the top of everything that comes up from the bottom: it says it can be swiped back down. */
export function SheetHandle() {
  return <View style={styles.handle} />;
}

/**
 * A finger or a mouse dragging the top of a panel down: the panel follows it (`drag`), and far or fast enough closes it
 * (`onClose`, told how fast the finger was as it let go, in px/ms, and how far down the panel is).
 * Plain responder props, spread on the part that can be dragged. It holds on from the press (unless a button in it was
 * pressed): a mouse is soon past that part, and what is under it then would never hand the drag back.
 */
export function useSwipeDown(onClose: (speed: number, from: number) => void) {
  const [drag] = useState(() => new Animated.Value(0));
  const start = useRef<number | null>(null);
  // Where the finger was in the last moments: its speed as it lets go, not over the whole way
  const trail = useRef<{ y: number; time: number }[]>([]);
  const follow = ({ nativeEvent: { pageY, timestamp } }: GestureResponderEvent) => {
    trail.current = [...trail.current.filter(({ time }) => timestamp - time <= flickOver), { y: pageY, time: timestamp }];
  };
  const handlers = {
    onStartShouldSetResponder: (event: GestureResponderEvent) => {
      start.current = event.nativeEvent.pageY;
      trail.current = [];
      follow(event);
      return true;
    },
    onResponderMove: (event: GestureResponderEvent) => {
      if (start.current === null) return;
      follow(event);
      drag.setValue(Math.max(0, event.nativeEvent.pageY - start.current - slack));
    },
    onResponderRelease: (event: GestureResponderEvent) => {
      const from = start.current;
      start.current = null;
      if (from === null) return;
      follow(event);
      const distance = event.nativeEvent.pageY - from;
      const [first] = trail.current;
      const speed = (event.nativeEvent.pageY - first.y) / Math.max(1, event.nativeEvent.timestamp - first.time);
      if (distance > swipeToClose || (distance > slack && speed > flickSpeed)) onClose(Math.max(0, speed), Math.max(0, distance - slack));
      else Animated.timing(drag, { toValue: 0, duration: motion.fast, useNativeDriver: useNative }).start();
    },
    onResponderTerminate: () => {
      start.current = null;
      drag.setValue(0);
    },
    // Web: a mouse dragged down would select the texts it passes, and the browser takes the drag away for that
    ...(Platform.OS === 'web' ? ({ onMouseDown: (event: { preventDefault: () => void }) => event.preventDefault() } as object) : {}),
  };
  return { drag, handlers };
}

/**
 * Content on top of the screen: a sheet from the bottom on a phone, a centered card on a wide screen. It comes in by
 * rising part of the way while it fades in, over a backdrop that fades in with it, and goes the same way back, a
 * little quicker. Put it inside `SheetPresence` (where the page decides whether it shows), so it can still play its
 * way out once the page has closed it. It starts to move once its window is up and drawn, never while it is still being
 * built, and on iOS and Android a field in it takes the focus once it is in (`useArrival`): the keyboard coming up
 * lays the sheet out again on every frame, in the middle of its move.
 *
 * Swiped down, or closed by its backdrop or the back button, it leaves at once and tells the page after: a page that
 * renders a lot as its sheet closes held it still for a third of a second. Swiped, it goes on down and out of the
 * window at the finger's speed.
 */
export function Sheet({ children, onClose, closeLabel, tall = false, shrinks = false, steady = false, untitled = false }: Props) {
  const { width, height } = useWindowDimensions();
  const sheet = width < 600;
  const hangs = steady && !sheet;
  const reduce = useReduceMotion();
  const left = useContext(Leaving);
  const leaving = left !== null;
  const [shown] = useState(() => new Animated.Value(0));
  const [dim] = useState(() => new Animated.Value(0));
  // Closed from the sheet itself, which leaves before the page has taken it away: sinking as it does when the page closes
  // it, or flung down by the finger
  const [going, setGoing] = useState<'sinks' | 'flung' | null>(null);
  // It has moved out (it may still hold its backdrop for the sheet that replaces it)
  const [panelGone, setPanelGone] = useState(false);
  const goes = leaving || going !== null;
  const flung = going === 'flung';
  const fling = useRef({ from: 0, speed: 0 });
  const dismiss = (how: 'sinks' | 'flung') => {
    if (goes) return;
    if (!reduce) setGoing(how);
    // The page only hears of it once the move has started, which its render would hold up
    setTimeout(onClose, 0);
  };
  const sink = () => dismiss('sinks');
  // A sheet from the bottom has a handle at its top, and swiping it down closes the sheet
  const swipe = useSwipeDown((speed, from) => {
    fling.current = { from, speed };
    dismiss('flung');
  });
  const { drag } = swipe;
  const panelHeight = useRef(0);
  // Opened again on its way out, or never taken away by the page: it is back
  const comeBack = useCallback(() => {
    setGoing(null);
    setPanelGone(false);
    drag.setValue(0);
  }, [drag]);
  const wasLeaving = useRef(leaving);
  useLayoutEffect(() => {
    if (wasLeaving.current && !leaving) comeBack();
    wasLeaving.current = leaving;
  }, [leaving, comeBack]);
  useEffect(() => {
    if (going === null || leaving) return;
    const timer = setTimeout(comeBack, pagePatience);
    return () => clearTimeout(timer);
  }, [going, leaving, comeBack]);
  // The tab bar stays where it is, under the backdrop; it only asks about the keyboard again once the sheet has gone
  useSheetUp(sheet && !leaving);

  // Its window is up and has been drawn once: only now does it start to move
  const [ready, setReady] = useState(false);
  const start = useRef<() => void>(() => {});
  useEffect(() => {
    let frame = 0;
    const go = () => setReady(true);
    const timer = setTimeout(go, windowPatience);
    start.current = () => {
      // Two frames: the first draws it where it starts from
      frame = requestAnimationFrame(() => {
        frame = requestAnimationFrame(() => {
          clearTimeout(timer);
          go();
        });
      });
    };
    // A browser has no window to wait for (and says `onShow` before this runs)
    if (Platform.OS === 'web') start.current();
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(timer);
    };
    // Once, as it comes up
  }, []);

  // What waits for it to be in: a field that takes the focus
  const isIn = useRef(false);
  const waiting = useRef(new Set<() => void>());
  const [arrival] = useState<Arrival>(() => ({
    whenOpen: (run) => {
      if (isIn.current) {
        run();
        return () => {};
      }
      waiting.current.add(run);
      return () => waiting.current.delete(run);
    },
  }));

  useEffect(() => {
    // The keyboard goes down together with the sheet, not after it
    if (goes) Keyboard.dismiss();
    const arrived = () => {
      isIn.current = true;
      const runs = [...waiting.current];
      waiting.current.clear();
      for (const run of runs) run();
    };
    if (reduce) {
      shown.setValue(goes ? 0 : 1);
      if (!goes && ready) arrived();
      return;
    }
    if (!goes && !ready) return;
    const ended = () => (goes ? setPanelGone(true) : arrived());
    if (goes && flung) {
      // On from where the finger let go, slowing down from its speed
      const left = Math.max(0, panelHeight.current - fling.current.from);
      const animation = Animated.timing(drag, {
        toValue: panelHeight.current,
        duration: Math.min(flungIn.most, Math.max(flungIn.least, (2 * left) / Math.max(fling.current.speed, 0.01))),
        easing: Easing.out(Easing.quad),
        useNativeDriver: useNative,
      });
      animation.start(({ finished }) => {
        if (finished) ended();
      });
      return () => animation.stop();
    }
    if (Platform.OS === 'web') {
      // The browser moves it (`webMove`)
      const timer = setTimeout(ended, goes ? motion.back : motion.sheet);
      return () => clearTimeout(timer);
    }
    const animation = Animated.timing(shown, {
      toValue: goes ? 0 : 1,
      // Out a little quicker than in; in eases out, so it settles softly, out eases in, so it leaves with intent
      duration: goes ? motion.back : motion.sheet,
      easing: goes ? Easing.bezier(...sheetTransitions.goes) : Easing.bezier(...sheetTransitions.comes),
      useNativeDriver: true,
    });
    animation.start(({ finished }) => {
      if (finished) ended();
    });
    return () => animation.stop();
  }, [goes, flung, ready, reduce, shown, drag]);

  // The backdrop fades with the sheet, except when two sheets change places (`useSheetSwap`)
  const { replaced, waits, over, covered, covers } = useSheetSwap(leaving, ready || reduce, dim);
  const [tookOver, setTookOver] = useState(false);
  if (waits && !tookOver) setTookOver(true);
  const native = Platform.OS !== 'web';
  // In a browser the new one's backdrop is there once the old one has gone; elsewhere they cross over (`handOver`)
  const dark = leaving ? replaced : (ready || reduce) && (native || !waits);
  const dimAtOnce = reduce || (dark && (tookOver || leaving));
  useEffect(() => {
    // Replaced: it stays as dark as it is until the new one takes over (`over`)
    if (!native || dark === leaving) return;
    if (reduce) {
      dim.setValue(dark ? 1 : 0);
      if (dark) covers();
      return;
    }
    const handsOver = dark && tookOver;
    const fade = Animated.timing(dim, {
      toValue: dark ? 1 : 0,
      delay: handsOver ? handOverAfter : 0,
      duration: handsOver ? handOver : leaving ? motion.back : motion.sheet,
      easing: handsOver ? Easing.linear : leaving ? Easing.bezier(...sheetTransitions.goes) : Easing.bezier(...sheetTransitions.comes),
      useNativeDriver: true,
    });
    fade.start(({ finished }) => {
      if (finished && dark) covers();
    });
    return () => fade.stop();
  }, [dark, dim, covers, tookOver, leaving, native, reduce]);
  // Gone for good once it has moved out, and handed its backdrop over if another took its place
  useEffect(() => {
    if (leaving && (panelGone || reduce) && (!replaced || covered || !native)) left?.();
  }, [leaving, panelGone, replaced, covered, native, reduce, left]);

  const rise = sheet ? sheetRise : cardRise;
  const web = Platform.OS === 'web';
  const move: Move = goes ? 'leaving' : ready || reduce ? 'up' : 'below';
  const insets = useSafeAreaInsets();
  return (
    <Modal visible transparent animationType="none" statusBarTranslucent navigationBarTranslucent onRequestClose={sink} onShow={Platform.OS === 'web' ? undefined : () => start.current()}>
      {/* Above the page, not in it: what is in the sheet doesn't scroll the page behind it */}
      <PageScrollContext.Provider value={null}>
        <KeyboardAvoidingView
          behavior="padding"
          pointerEvents={goes ? 'none' : 'auto'}
          style={[styles.container, sheet ? styles.bottom : styles.center, hangs && styles.hangs]}
        >
          <Animated.View {...webMove('backdrop', dark ? 'up' : leaving ? 'leaving' : 'below', dimAtOnce)} style={[styles.backdrop, web ? null : { opacity: over ? Animated.subtract(1, over) : dim }]}>
            <Pressable accessibilityRole="button" accessibilityLabel={closeLabel} onPress={sink} style={StyleSheet.absoluteFill} />
          </Animated.View>
          <Animated.View
            {...webMove(sheet ? 'sheet' : 'card', move, reduce, flung)}
            onLayout={(event) => {
              panelHeight.current = event.nativeEvent.layout.height;
            }}
            style={[
              sheet ? styles.sheetWrap : styles.cardWrap,
              tall && (sheet ? [styles.tallWrap, { marginTop: insets.top + tallGap }] : { height: height * tallCard }),
              hangs && { marginTop: height * steadyTop },
              shrinks && [styles.shrinks, sheet && { marginTop: insets.top + spacing.s }],
              web
                ? sheet && { transform: [{ translateY: swipe.drag }] }
                : {
                    // Visible over the first part of the way, so it is there while it still moves
                    opacity: shown.interpolate({ inputRange: [0, 0.6, 1], outputRange: [0, 1, 1] }),
                    transform: [
                      { translateY: Animated.add(shown.interpolate({ inputRange: [0, 1], outputRange: [rise, 0] }), sheet ? swipe.drag : 0) },
                      ...(sheet ? [] : [{ scale: shown.interpolate({ inputRange: [0, 1], outputRange: [sheetTransitions.cardScale, 1] }) }]),
                    ],
                  },
            ]}
          >
            {/* Never taller than most of the screen; content that can get longer scrolls in a view of its own */}
            <View style={[styles.panel, sheet ? styles.sheet : styles.card, untitled && !sheet && styles.untitledCard, tall ? styles.tall : { maxHeight: height * (hangs ? steadyCard : 0.85) }, tall && !sheet && styles.tallCard, shrinks && styles.shrinks]}>
              <ArrivalContext.Provider value={arrival}>{children}</ArrivalContext.Provider>
              {sheet && Platform.OS === 'ios' ? <View style={styles.behindKeyboard} /> : null}
              {sheet ? (
                // Over the top of the sheet, so the handle takes no room from what is in it
                <View style={[styles.swipeZone, !untitled && styles.titledSwipeZone, tall && styles.tallSwipeZone]} {...swipe.handlers}>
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
    const timer = setTimeout(done, 2 * (handOverAfter + handOver));
    return () => clearTimeout(timer);
  }, [leaving, done]);
  return <Leaving.Provider value={leaving ? done : null}>{open ? children : last}</Leaving.Provider>;
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  bottom: { justifyContent: 'flex-end' },
  center: { justifyContent: 'center', alignItems: 'center' },
  hangs: { justifyContent: 'flex-start' },
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: colors.scrim },
  sheetWrap: { width: '100%' },
  // As wide as the window to center the card, so it must let clicks beside the card through to the backdrop
  cardWrap: { width: '100%', alignItems: 'center', pointerEvents: 'box-none' },
  panel: { backgroundColor: colors.surface, padding: spacing.xl, gap: spacing.l, ...fadingShadow.raised },
  // Room at the top for the handle
  sheet: { borderTopLeftRadius: radius.large, borderTopRightRadius: radius.large, paddingTop: spacing.xl + spacing.xs },
  // The sheet's white goes on behind iOS's keyboard, which is translucent and has round corners. Counted from
  // the bottom: a percentage from the top leaves out the sheet's padding on iOS, and would cover its last button
  behindKeyboard: { position: 'absolute', bottom: -500, left: 0, right: 0, height: 500, backgroundColor: colors.surface, pointerEvents: 'none' },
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
  // The heading's first line too, which is nothing to press
  titledSwipeZone: { height: spacing.xl + spacing.xs + textStyles.heading.lineHeight },
  tallSwipeZone: { height: 96 },
});

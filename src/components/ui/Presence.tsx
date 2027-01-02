import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Easing, Platform, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { colors, motion, radius, spacing } from '@/theme';

import { useLayoutReduceMotion, useReduceMotion } from './Appear';
import { Animated } from './animated';

/**
 * Whether items just appear and vanish, without their room opening: with reduced motion, or a page without layout
 * motion unless the list `moves`.
 */
function useInstant(moves = false) {
  const still = useLayoutReduceMotion();
  const reduce = useReduceMotion();
  return moves ? reduce : still;
}

/** What a `Presence` item tells what is inside it: when its room is open. */
export type Arrival = {
  /** Runs `run` once the item's room is open: at once if it is, else as soon as it has opened. Returns a cancel. */
  whenOpen: (run: () => void) => () => void;
};

/** Also given by a `Sheet`, to what is in it: open once it has come in. */
export const ArrivalContext = createContext<Arrival | null>(null);

/**
 * The `Presence` item around a component, if any. A text field uses it to take the focus only once its room is open:
 * on iOS and Android the page scrolls a focused field above the keyboard once, as it takes the focus, which it can't
 * do while the room that will hold the field is still closed (the page isn't long enough yet).
 */
export function useArrival() {
  return useContext(ArrivalContext);
}

export type PresenceItem = {
  key: string;
  node: ReactNode;
  /** Shows without arriving: it was there already in another shape, e.g. the row made of the line just typed. */
  still?: boolean;
  /** Stacks over the items after it, for something that floats out of it (the suggestions under a line). */
  raised?: boolean;
  /**
   * Shown behind the item only while it goes, for one without a box of its own (a row of text): it then fades and
   * shrinks as one solid thing, like a field does.
   */
  leavingBox?: StyleProp<ViewStyle>;
  /** The room starts this many pixels open, taking over from something that went at the same moment. */
  openFrom?: number;
  /**
   * Arriving, its whole room is there at once and it only fades in: for what comes back just as the page
   * gets shorter elsewhere (cooking mode turned off). A room opening slowly would leave the page too short for where it is scrolled, so it
   * would jump up and glide back. It goes like any other.
   */
  roomAtOnce?: boolean;
};

type Leaving = PresenceItem & {
  /** The key it came after, to keep its place while it goes. */
  after: string | null;
};

/** `shown` with the leaving items back where they were. */
function merge(shown: PresenceItem[], leaving: Leaving[]) {
  const all: (PresenceItem & { leaving: boolean })[] = shown.map((item) => ({ ...item, leaving: false }));
  for (const gone of leaving) {
    const at = gone.after === null ? 0 : all.findIndex((item) => item.key === gone.after) + 1;
    all.splice(at, 0, { ...gone, leaving: true });
  }
  return all;
}

type Props = {
  items: PresenceItem[];
  /** One thing in the place of another: what goes as something new arrives is gone at once. */
  swap?: boolean;
  /** The items it starts with arrive too, for a list that appears where something else was. */
  arrive?: boolean;
  /** Rooms open and close in `quickRoomTime` instead: for something the person folds open and shut on purpose and
   * often (the grocery list's ticked items), where the usual time feels slow. Not for things that come and go by
   * themselves, which keep the one time so two at once move as one. */
  quick?: boolean;
  /**
   * On a page without layout motion (`StillLayout`), its items still come and go as everywhere else (rooms opening and
   * closing): for the one list such a page keeps moving (the grocery rows added and removed). With reduced motion, or
   * a tab out of sight, they still just show and vanish.
   */
  moves?: boolean;
};

/**
 * A list whose items come and go fluidly. A new item's room opens, so what is below glides down, and the item fades in
 * as it does. A removed item fades as its room closes, and what is below glides back up. Nothing scales or moves.
 * Every room opens and closes over the same time along the same curve, so when one item goes as another comes (a hint
 * moving from one field to the next), what is below moves once, smoothly. Items there from the start just show. A
 * removed item stays mounted (the same one, not a copy) until it has gone, so the list's owner removes it right away,
 * as usual. Space between items belongs inside a node, so it moves along; never switch it on and off around the list.
 */
export function Presence({ items, swap = false, arrive = false, quick = false, moves = false }: Props) {
  const reduce = useInstant(moves);
  // Only the items of the first render just show: one that comes back later under the same key (a grocery unticked
  // again) arrives like any other, or it would appear at once while what it replaces is still closing
  const [initial, setInitial] = useState(() => new Set(arrive ? [] : items.map((item) => item.key)));
  const [previous, setPrevious] = useState(items);
  const [leaving, setLeaving] = useState<Leaving[]>([]);

  // Compared while rendering, so a removed item never drops out for a frame, which would unmount it
  if (previous !== items) {
    const present = new Set(items.map((item) => item.key));
    const before = merge(previous, leaving);
    setPrevious(items);
    if (initial.size) setInitial(new Set());
    const replaced = swap && items.some((item) => !previous.some((other) => other.key === item.key));
    setLeaving(
      reduce || replaced
        ? []
        : before
            .map((item, index) => ({ ...item, after: index > 0 ? before[index - 1].key : null }))
            .filter((item) => !present.has(item.key)),
    );
  }

  return (
    <>
      {merge(items, leaving).map((item) => (
        <Item
          key={item.key}
          item={item}
          enters={!initial.has(item.key) && !item.still}
          leaving={item.leaving}
          time={quick ? quickRoomTime : roomTime}
          moves={moves}
          onGone={() => setLeaving((list) => list.filter((other) => other.key !== item.key))}
        />
      ))}
    </>
  );
}

// Cuts off what is above and below the room without becoming something that can be scrolled. It reaches past the sides,
// where a row's rounded fill may stick out, which must not be sliced off
const bleed = spacing.l;
const clip = { overflow: Platform.OS === 'web' ? 'clip' : 'hidden', marginHorizontal: -bleed, paddingHorizontal: bleed } as ViewStyle;
// On iOS and Android what is in a room lies free of it while the room moves: the layout there squeezes a child into its
// parent's height, so in a closed room it measured 0, was never told its height and only showed once the wait for it ran
// out, in one jump. A browser lays it out at its own height either way
const free: ViewStyle | null = Platform.OS === 'web' ? null : { position: 'absolute', top: 0, left: bleed, right: bleed };

// One time and curve for every room, opening and closing: two that run together then add up to one smooth move
// Slow enough to follow, with a gentle start and a gentle end, so it never reads as a jump
export const roomTime = motion.base;
export const roomCurve = Easing.bezier(0.4, 0, 0.2, 1);
// The shorter time of a `quick` list
export const quickRoomTime = 170;
// How long the content takes to fade in or out within that time
const fadeTime = motion.fast + 20;

// Arriving items not yet measured, across every list: an item leaving in the same update (a row unticked out of one
// list into another) waits for them, so its room closes as theirs open, frame for frame, and what is below stays put.
// An arriving item can only start once its height is known, which takes a frame or more
const unmeasured = new Set<object>();
const started = new Set<() => void>();
function arrivalStarted(token: object) {
  if (!unmeasured.delete(token) || unmeasured.size) return;
  const waiting = [...started];
  started.clear();
  waiting.forEach((run) => run());
}
/** Runs `run` once no arriving item is still waiting to be measured: now, or when the last one starts. */
function afterArrivals(run: () => void) {
  if (!unmeasured.size) {
    run();
    return () => {};
  }
  started.add(run);
  return () => {
    started.delete(run);
  };
}

type ItemProps = { item: PresenceItem; enters: boolean; leaving: boolean; time: number; moves: boolean; onGone: () => void };

function Item({ item, enters, leaving, time, moves, onGone }: ItemProps) {
  const reduce = useInstant(moves);
  const start = enters ? 0 : 1;
  // Fixed when it arrives
  const [roomAtOnce] = useState(() => enters && Boolean(item.roomAtOnce));
  // How far the room is open, and how solid the content is
  const [room] = useState(() => new Animated.Value(roomAtOnce ? 1 : start));
  const [solid] = useState(() => new Animated.Value(start));
  const [height, setHeight] = useState(0);
  const [entered, setEntered] = useState(!enters);
  // Shown at once (reduced motion, or a tab out of sight), it has arrived: it doesn't come in again once motion is back
  if (reduce && !leaving && !entered) setEntered(true);
  const measured = height > 0;
  // Fixed when it arrives
  const [openFrom] = useState(() => item.openFrom ?? 0);
  // Known to the items leaving in the same update before their effects run (layout effects run first)
  const [token] = useState(() => ({}));
  useLayoutEffect(() => {
    // One with its room at once has nothing to measure first
    if (!enters || roomAtOnce || reduce || entered || leaving) return;
    unmeasured.add(token);
    // Never holds the others up for long: one that isn't measured in time lets them go
    const late = setTimeout(() => arrivalStarted(token), 2 * roomTime);
    return () => {
      clearTimeout(late);
      arrivalStarted(token);
    };
  }, [enters, roomAtOnce, reduce, entered, leaving, token]);

  // What waits for the room to be open (a field to focus), run once it is
  const open = entered || reduce;
  const isOpen = useRef(open);
  const waiting = useRef(new Set<() => void>());
  useEffect(() => {
    isOpen.current = open;
    if (!open) return;
    const runs = [...waiting.current];
    waiting.current.clear();
    for (const run of runs) run();
  }, [open]);
  const [arrival] = useState<Arrival>(() => ({
    whenOpen: (run) => {
      if (isOpen.current) {
        run();
        return () => {};
      }
      waiting.current.add(run);
      return () => waiting.current.delete(run);
    },
  }));

  useEffect(() => {
    // Only one on its way in holds the others up: once it goes, is shown at once or is already in, it lets them go
    if (leaving || reduce || entered) arrivalStarted(token);
    if (leaving || reduce) return;
    if (entered) {
      // Also after coming back while it was on its way out
      room.setValue(1);
      solid.setValue(1);
      return;
    }
    if (!measured && !roomAtOnce) {
      // Never stays closed: an item whose height isn't known in time just shows (on Android a new row once never
      // opened, which left Add ingredient doing nothing)
      const late = setTimeout(() => setEntered(true), 2 * roomTime);
      return () => clearTimeout(late);
    }
    const timing = (value: Animated.Value, duration: number, delay: number, easing: (t: number) => number) =>
      Animated.timing(value, { toValue: 1, duration, delay, easing, useNativeDriver: false });
    // Also after coming back while it was on its way out
    if (roomAtOnce) room.setValue(1);
    const arrive = Animated.parallel([
      ...(roomAtOnce ? [] : [timing(room, time, 0, roomCurve)]),
      // The content waits until there is somewhere to go
      timing(solid, Math.min(fadeTime, time), 40 * (time / roomTime), Easing.out(Easing.quad)),
    ]);
    arrive.start(({ finished }) => finished && setEntered(true));
    arrivalStarted(token);
    return () => arrive.stop();
  }, [leaving, entered, reduce, measured, room, solid, time, token, roomAtOnce]);

  useEffect(() => {
    if (!leaving) return;
    const timing = (value: Animated.Value, duration: number, easing: (t: number) => number) =>
      Animated.timing(value, { toValue: 0, duration, easing, useNativeDriver: false });
    const go = Animated.parallel([
      // Two things only: the room closes over the whole time, and what is in it fades a little ahead of it
      timing(room, time, roomCurve),
      timing(solid, Math.min(fadeTime, time), Easing.out(Easing.quad)),
    ]);
    // Together with what arrives at the same moment (see `afterArrivals`). From the next frame on, as that can be an
    // update later: leaving one field for the next is two events (blur, then focus), each rendered by itself, so the
    // old field's hint goes before the new one's has come, and the rows below dipped and came back
    let cancel: (() => void) | undefined;
    const frame = requestAnimationFrame(() => {
      cancel = afterArrivals(() => go.start(({ finished }) => finished && onGone()));
    });
    return () => {
      cancelAnimationFrame(frame);
      cancel?.();
      go.stop();
    };
    // onGone is new on every render; the item goes once
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [leaving, room, solid, time]);

  // At rest it is a plain box without a fixed height or a transform, so the content can grow and text stays crisp
  const moving = (!entered && !reduce) || leaving;
  const roomMoves = moving && (leaving || !roomAtOnce);

  return (
    <Animated.View
      // What is on its way out can't be used any more
      pointerEvents={leaving ? 'none' : 'auto'}
      aria-hidden={leaving || undefined}
      // The web raises the item with keyboard focus over the others, so its focus ring isn't painted over (WebStyles)
      {...(Platform.OS === 'web' ? ({ dataSet: { presenceItem: 'true' } } as object) : {})}
      // The room opens and closes, and while it moves what is in it is clipped to it: an arriving item would otherwise be
      // drawn over what is still below it (a row unticked back into the list, over the add line), a leaving one under
      // what closes in from below, text over text. A field in it takes the focus only once its room is open
      // (`useArrival`), so the clip never cuts off a focus ring
      style={[
        item.raised ? styles.raised : null,
        roomMoves ? { height: room.interpolate({ inputRange: [0, 1], outputRange: [leaving ? 0 : openFrom, height] }) } : null,
        roomMoves ? clip : null,
      ]}
    >
      <Animated.View
        style={[
          roomMoves ? free : null,
          moving
            ? {
                opacity: solid,
                // Centred in its room while the room moves, so it opens and closes round its middle
                transform: [{ translateY: room.interpolate({ inputRange: [0, 1], outputRange: [((leaving ? 0 : openFrom) - height) / 2, 0] }) }],
              }
            : null,
        ]}
      >
        {/* The height is what it was when it started to go: following changes on the way out would make it jerk */}
        <View onLayout={leaving ? undefined : (event) => setHeight(event.nativeEvent.layout.height)}>
          {leaving && item.leavingBox ? <View style={[styles.box, item.leavingBox]} /> : null}
          <ArrivalContext.Provider value={arrival}>{item.node}</ArrivalContext.Provider>
        </View>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  raised: { zIndex: 1 },
  box: { ...StyleSheet.absoluteFill, borderRadius: radius.pill, backgroundColor: colors.hoverFill },
});

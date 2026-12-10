import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, Platform, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { colors, motion, radius, spacing } from '@/theme';

import { useReduceMotion } from './Appear';

/** Whether items just appear and vanish, without their room opening: with reduced motion. */
function useInstant() {
  return useReduceMotion();
}

/** What a `Presence` item tells what is inside it: when its room is open. */
type Arrival = {
  /** Runs `run` once the item's room is open: at once if it is, else as soon as it has opened. Returns a cancel. */
  whenOpen: (run: () => void) => () => void;
};

const ArrivalContext = createContext<Arrival | null>(null);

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
  /** Arrives without fading: its room opens, and what is in it is there at once (it was written in the line just now). */
  opaque?: boolean;
  /** Stacks over the items after it, for something that floats out of it (the suggestions under a line). */
  raised?: boolean;
  /**
   * Shown behind the item only while it goes, for one without a box of its own (a row of text): it then fades and
   * shrinks as one solid thing, like a field does.
   */
  leavingBox?: StyleProp<ViewStyle>;
  /** The room starts this many pixels open, taking over from something that went at the same moment. */
  openFrom?: number;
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
};

/**
 * A list whose items come and go fluidly. A new item's room opens, so what is below glides down, and the item fades in
 * as it does. A removed item fades as its room closes, and what is below glides back up. Nothing scales or moves.
 * Every room opens and closes over the same time along the same curve, so when one item goes as another comes (a hint
 * moving from one field to the next), what is below moves once, smoothly. Items there from the start just show. A
 * removed item stays mounted (the same one, not a copy) until it has gone, so the list's owner removes it right away,
 * as usual. Space between items belongs inside a node, so it moves along; never switch it on and off around the list.
 */
export function Presence({ items, swap = false, arrive = false }: Props) {
  const reduce = useInstant();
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

// One time and curve for every room, opening and closing: two that run together then add up to one smooth move
// Slow enough to follow, with a gentle start and a gentle end, so it never reads as a jump
export const roomTime = motion.base;
export const roomCurve = Easing.bezier(0.4, 0, 0.2, 1);
// How long the content takes to fade in or out within that time
const fadeTime = motion.fast + 20;

type ItemProps = { item: PresenceItem; enters: boolean; leaving: boolean; onGone: () => void };

function Item({ item, enters, leaving, onGone }: ItemProps) {
  const reduce = useInstant();
  const start = enters ? 0 : 1;
  // How far the room is open, and how solid the content is
  const [room] = useState(() => new Animated.Value(start));
  // Fixed when it arrives
  const [opaque] = useState(() => Boolean(item.opaque));
  const [solid] = useState(() => new Animated.Value(opaque ? 1 : start));
  const [height, setHeight] = useState(0);
  const [entered, setEntered] = useState(!enters);
  const measured = height > 0;
  // Fixed when it arrives
  const [openFrom] = useState(() => item.openFrom ?? 0);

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
    if (leaving || reduce) return;
    if (entered) {
      // Also after coming back while it was on its way out
      room.setValue(1);
      solid.setValue(1);
      return;
    }
    if (!measured) {
      // Never stays closed: an item whose height isn't known in time just shows (on Android a new row once never
      // opened, which left Add ingredient doing nothing)
      const late = setTimeout(() => setEntered(true), 2 * roomTime);
      return () => clearTimeout(late);
    }
    const timing = (value: Animated.Value, duration: number, delay: number, easing: (t: number) => number) =>
      Animated.timing(value, { toValue: 1, duration, delay, easing, useNativeDriver: false });
    const arrive = Animated.parallel([
      timing(room, roomTime, 0, roomCurve),
      // The content waits until there is somewhere to go
      ...(opaque ? [] : [timing(solid, fadeTime, 40, Easing.out(Easing.quad))]),
    ]);
    arrive.start(({ finished }) => finished && setEntered(true));
    return () => arrive.stop();
  }, [leaving, entered, reduce, measured, room, solid, opaque]);

  useEffect(() => {
    if (!leaving) return;
    const timing = (value: Animated.Value, duration: number, easing: (t: number) => number) =>
      Animated.timing(value, { toValue: 0, duration, easing, useNativeDriver: false });
    const go = Animated.parallel([
      // Two things only: the room closes over the whole time, and what is in it fades a little ahead of it
      timing(room, roomTime, roomCurve),
      timing(solid, fadeTime, Easing.out(Easing.quad)),
    ]);
    go.start(({ finished }) => finished && onGone());
    return () => go.stop();
    // onGone is new on every render; the item goes once
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [leaving, room, solid]);

  // At rest it is a plain box without a fixed height or a transform, so the content can grow and text stays crisp
  const moving = (!entered && !reduce) || leaving;

  return (
    <Animated.View
      // What is on its way out can't be used any more
      pointerEvents={leaving ? 'none' : 'auto'}
      aria-hidden={leaving || undefined}
      // Only the room opens and closes; the content is never clipped, which would cut off focus rings
      // The room opens and closes. An arriving item is never clipped, which would cut off its focus ring; a leaving one
      // is, or what closes in from below would slide across it, text over text
      style={[
        item.raised ? styles.raised : null,
        moving ? { height: room.interpolate({ inputRange: [0, 1], outputRange: [leaving ? 0 : openFrom, height] }) } : null,
        leaving ? clip : null,
      ]}
    >
      <Animated.View
        style={
          moving
            ? { opacity: solid }
            : null
        }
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

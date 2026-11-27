import { useEffect, useState, type ReactNode } from 'react';
import { Animated, Easing, Platform, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { colors, motion, radius, spacing } from '@/theme';

import { useReduceMotion } from './Appear';

export type PresenceItem = {
  key: string;
  node: ReactNode;
  /**
   * Takes its room at once and only grows into it, for an item that replaces something that goes at the same moment
   * (a field in place of its add button), where opening the room would make what is below jump up and slide back.
   */
  inPlace?: boolean;
  /** Only the room opens and closes, and the content fades, without growing: for a hint or a bit of space. */
  plain?: boolean;
  /** Shows without arriving: it was there already in another shape, e.g. the row made of the line just typed. */
  still?: boolean;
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
 * A list whose items come and go fluidly. A new item's room opens, so what is below glides down, and the item grows
 * into it from its bottom left corner, as if out of the add button below the list. A removed item fades as its room closes.
 * Every room opens and closes over the same time along the same curve, so when one item goes as another comes (a hint
 * moving from one field to the next), what is below moves once, smoothly. Items there from the start just show. A
 * removed item stays mounted (the same one, not a copy) until it has gone, so the list's owner removes it right away,
 * as usual. Space between items belongs inside a node, so it moves along; never switch it on and off around the list.
 */
export function Presence({ items, swap = false, arrive = false }: Props) {
  const reduce = useReduceMotion();
  const [initial] = useState(() => new Set(arrive ? [] : items.map((item) => item.key)));
  const [previous, setPrevious] = useState(items);
  const [leaving, setLeaving] = useState<Leaving[]>([]);

  // Compared while rendering, so a removed item never drops out for a frame, which would unmount it
  if (previous !== items) {
    const present = new Set(items.map((item) => item.key));
    const before = merge(previous, leaving);
    setPrevious(items);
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

// How small an item is as it starts to grow. It is anchored at its bottom left corner, next to the add button below it,
// so it seems to come out of that button, and to go back into it
const small = 0.92;
const fromAddButton: ViewStyle = { transformOrigin: 'left bottom' };

// Cuts off what is above and below the room without becoming something that can be scrolled. It reaches past the sides,
// where a row's rounded fill may stick out, which must not be sliced off
const bleed = spacing.l;
const clip = { overflow: Platform.OS === 'web' ? 'clip' : 'hidden', marginHorizontal: -bleed, paddingHorizontal: bleed } as ViewStyle;

// One time and curve for every room, opening and closing: two that run together then add up to one smooth move
const roomTime = motion.fast + 30;
const roomCurve = Easing.bezier(0.25, 0.1, 0.2, 1);
// Quick to get going, gentle to arrive, and never past where it is going
const glide = Easing.bezier(0.2, 0, 0, 1);

type ItemProps = { item: PresenceItem; enters: boolean; leaving: boolean; onGone: () => void };

function Item({ item, enters, leaving, onGone }: ItemProps) {
  const reduce = useReduceMotion();
  const start = enters ? 0 : 1;
  // How far the room is open, how solid the content is, and how far it has grown
  const [room] = useState(() => new Animated.Value(start));
  const [solid] = useState(() => new Animated.Value(start));
  const [size] = useState(() => new Animated.Value(start));
  const [height, setHeight] = useState(0);
  const [entered, setEntered] = useState(!enters);
  const measured = height > 0;
  // Fixed when it arrives
  const [openFrom] = useState(() => item.openFrom ?? 0);

  useEffect(() => {
    if (leaving || reduce) return;
    if (entered) {
      // Also after coming back while it was on its way out
      room.setValue(1);
      solid.setValue(1);
      size.setValue(1);
      return;
    }
    if (!measured) return;
    const timing = (value: Animated.Value, duration: number, delay: number, easing: (t: number) => number) =>
      Animated.timing(value, { toValue: 1, duration, delay, easing, useNativeDriver: false });
    const arrive = Animated.parallel([
      timing(room, roomTime, 0, roomCurve),
      // The content waits until there is somewhere to go
      timing(solid, motion.quick + 30, 30, Easing.out(Easing.quad)),
      timing(size, roomTime, 0, glide),
    ]);
    arrive.start(({ finished }) => finished && setEntered(true));
    return () => arrive.stop();
  }, [leaving, entered, reduce, measured, room, solid, size]);

  useEffect(() => {
    if (!leaving) return;
    const timing = (value: Animated.Value, duration: number, easing: (t: number) => number) =>
      Animated.timing(value, { toValue: 0, duration, easing, useNativeDriver: false });
    const go = Animated.parallel([
      // Two things only, over the whole time: the room closes, and what is in it fades. It doesn't shrink as well
      timing(room, roomTime, roomCurve),
      timing(solid, roomTime, Easing.out(Easing.quad)),
    ]);
    go.start(({ finished }) => finished && onGone());
    return () => go.stop();
    // onGone is new on every render; the item goes once
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [leaving, room, solid]);

  // At rest it is a plain box without a fixed height or a transform, so the content can grow and text stays crisp
  const moving = (!entered && !reduce) || leaving;
  // Until it is measured, an item that opens its room has none yet
  const roomMoves = moving && (leaving || !item.inPlace);

  return (
    <Animated.View
      // What is on its way out can't be used any more
      pointerEvents={leaving ? 'none' : 'auto'}
      aria-hidden={leaving || undefined}
      // Only the room opens and closes; the content is never clipped, which would cut off focus rings
      // The room opens and closes. An arriving item is never clipped, which would cut off its focus ring; a leaving one
      // is, or what closes in from below would slide across it, text over text
      style={[
        roomMoves ? { height: room.interpolate({ inputRange: [0, 1], outputRange: [leaving ? 0 : openFrom, height] }) } : null,
        leaving ? clip : null,
      ]}
    >
      <Animated.View
        style={
          moving
            ? [
                fromAddButton,
                { opacity: solid },
                item.plain || leaving ? null : { transform: [{ scale: size.interpolate({ inputRange: [0, 1], outputRange: [small, 1] }) }] },
              ]
            : null
        }
      >
        {/* The height is what it was when it started to go: following changes on the way out would make it jerk */}
        <View onLayout={leaving ? undefined : (event) => setHeight(event.nativeEvent.layout.height)}>
          {leaving && item.leavingBox ? <View style={[styles.box, item.leavingBox]} /> : null}
          {item.node}
        </View>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  box: { ...StyleSheet.absoluteFill, borderRadius: radius.pill, backgroundColor: colors.hoverFill },
});

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Easing, PanResponder, Platform, StyleSheet, View, type GestureResponderHandlers, type LayoutChangeEvent, type ViewStyle } from 'react-native';

import { colors, motion, radius } from '@/theme';

import { Animated } from './animated';
import { useReduceMotion, useReduceMotionNow } from './Appear';
import { haptics } from './haptics';
import { DragHandleIcon } from './icons';
import { roomCurve } from './Presence';
import { usePageScroll } from './scrollContext';
import { shadow } from './shadow';
import { controlMetrics } from './size';

type Options = {
  /** The keys of the rows in order. */
  keys: string[];
  /** The rows that move together when `key` is dragged, in order, `key` included (a group's title and its ingredients). */
  blockOf?: (key: string) => string[];
  /** Whether the block may land before `others[insert]` (`insert` = how many of the other rows are above it). */
  canDropAt?: (block: string[], others: string[], insert: number) => boolean;
  /** The block was dropped: it goes before `others[insert]`, `others` being the rows without it. */
  onMove: (block: string[], insert: number) => void;
};

/** What is being dragged, for rendering: the dragged rows are raised, and lifted until they are let go. */
type Drag = { block: string[]; settling: boolean };

/** One drag, from grab to the row resting in its place. Kept out of state: it changes on every move. */
type Session = {
  block: string[];
  /** Where the block's top was (from the list's top) when it was grabbed. */
  startTop: number;
  /** How far the finger has moved, and how far the page has scrolled since the grab. */
  dy: number;
  scroll: number;
  startOffset: number;
  moveY: number;
  insert: number;
  /** The rows the block lands before (the others from `insert` on): its place, even when rows come and go while it is held. */
  before: string[];
  frame: { top: number; height: number } | null;
  settling: boolean;
  stop: () => void;
};

/** How near the edge of the page (px) the finger starts the page scrolling, and the fastest it goes (px per tick). */
const edge = 80;
const fastest = 16;

// The others make way in a room's time and curve; the dropped row settles into its place a little quicker
const glide = motion.base;
const settle = motion.back;
const small = controlMetrics('small');

/** How far a row can be pulled past the list's end at most (px): it gives less the further it goes, never more. */
const stretch = 100;

/**
 * `value` kept between `min` and `max` on a rubber band: what goes past them is cut down to a part of `stretch` that
 * grows ever more slowly (the overscroll curve of iOS, coefficient 0.55), so a pull past the end gives a little and stops.
 */
export function band(value: number, min: number, max: number) {
  const give = (past: number) => (1 - 1 / ((past * 0.55) / stretch + 1)) * stretch;
  if (value < min) return min - give(min - value);
  if (value > max) return max + give(value - max);
  return value;
}

/**
 * On the web, while a row is held and until it rests, the whole page shows the grabbing cursor (`WebStyles`): the
 * pointer passes over fields, buttons and text on the way, and none of them may change it.
 */
function grabbing(on: boolean) {
  if (Platform.OS !== 'web' || typeof document === 'undefined') return;
  document.documentElement.toggleAttribute('data-reordering', on);
}

/**
 * Reordering a list of rows by dragging a handle (or with the arrow keys on the handle, or the move actions of a screen
 * reader). The dragged row lifts and follows the finger while the others glide out of the way to show where it will
 * land; let go, it glides into that place, and only then does the list change, through `onMove`. Rows can be of any
 * height (which may change during the drag: a hint closing, a step's ingredients line), and several rows can move as one.
 * Spread `row(key)` on a kit `Animated.View` that wraps each row, put the row's field inside `Lifted` with
 * `lifted(key)`, give `handle(key)` to its `DragHandle`, and in a `Presence` give the item `raised: raised(key)`.
 */
export function useReorder({ keys, blockOf, canDropAt, onMove }: Options) {
  const [drag, setDrag] = useState<Drag | null>(null);
  const page = usePageScroll();
  const reduce = useReduceMotion();
  // Every row's height, kept up to date: where a row is is worked out from the heights of those above it
  const heights = useRef(new Map<string, number>());
  const offsets = useRef(new Map<string, Animated.Value>());
  // Where each of the other rows is gliding to
  const targets = useRef(new Map<string, number>());
  const session = useRef<Session | null>(null);
  const latest = useRef({ keys, blockOf, canDropAt, onMove, reduce });
  useLayoutEffect(() => {
    latest.current = { keys, blockOf, canDropAt, onMove, reduce };
  });

  // Once the list has its new order (or the drag ended where it began), the rows are plain again
  useLayoutEffect(() => {
    if (drag) return;
    offsets.current.forEach((value) => value.setValue(0));
    targets.current.clear();
  }, [drag]);
  useEffect(
    () => () => {
      if (session.current) grabbing(false);
      session.current?.stop();
    },
    [],
  );

  const offsetOf = (key: string) => {
    let value = offsets.current.get(key);
    if (!value) {
      value = new Animated.Value(0);
      offsets.current.set(key, value);
    }
    return value;
  };
  const heightOf = (key: string) => heights.current.get(key) ?? 0;
  const topOf = (key: string, list = latest.current.keys) => {
    let top = 0;
    for (const other of list) {
      if (other === key) break;
      top += heightOf(other);
    }
    return top;
  };
  const sizeOf = (block: string[]) => block.reduce((sum, key) => sum + heightOf(key), 0);

  const blockFor = (key: string) => latest.current.blockOf?.(key) ?? [key];
  const allowed = (block: string[], others: string[], insert: number) => latest.current.canDropAt?.(block, others, insert) ?? true;

  /** The nearest place the block may land, starting from where it was put. */
  function snap(block: string[], others: string[], wanted: number): number {
    for (let distance = 0; distance <= others.length; distance += 1) {
      for (const insert of [wanted - distance, wanted + distance]) {
        if (insert >= 0 && insert <= others.length && allowed(block, others, insert)) return insert;
      }
    }
    return wanted;
  }

  function glideTo(key: string, target: number) {
    if (targets.current.get(key) === target) return;
    targets.current.set(key, target);
    const value = offsetOf(key);
    if (latest.current.reduce) value.setValue(target);
    else Animated.timing(value, { toValue: target, duration: glide, easing: roomCurve, useNativeDriver: false }).start();
  }

  /** The block under the finger, and the others out of its way: after a move, a scroll or a row changing height. */
  function update() {
    const current = session.current;
    if (!current || current.settling) return;
    const { keys: list } = latest.current;
    // A row can go while another is held (leaving the field being typed in tidies it: an empty line goes)
    const block = current.block.filter((key) => list.includes(key));
    if (!block.length) return;
    current.block = block;
    const others = list.filter((key) => !block.includes(key));
    const top = topOf(block[0]);
    const size = sizeOf(block);
    const shift = current.dy + current.scroll;
    // Within the list it is pinned to the finger, even when rows above it changed height since it was grabbed; past the
    // first or last row it follows on a rubber band, giving less the further it is pulled
    const total = list.reduce((sum, key) => sum + heightOf(key), 0);
    const above = band(current.startTop + shift, 0, Math.max(0, total - size));
    for (const key of block) offsetOf(key).setValue(above - top);
    // A row makes way once the held block's leading edge passes its middle: the bottom edge for those below where it was,
    // the top edge for those above, so a tall row doesn't have to travel further than a short one
    const below = above + size;
    const original = list.indexOf(block[0]);
    const wanted = others.filter((key, at) => {
      const middle = topOf(key) + heightOf(key) / 2;
      return at < original ? above >= middle : below > middle;
    }).length;
    const insert = snap(block, others, wanted);
    if (insert !== current.insert) haptics.select();
    current.insert = insert;
    current.before = others.slice(insert);
    others.forEach((key, at) => {
      if (insert > original && at >= original && at < insert) glideTo(key, -size);
      else if (insert < original && at >= insert && at < original) glideTo(key, size);
      else glideTo(key, 0);
    });
  }

  function start(key: string, pageY: number) {
    if (session.current) return;
    const block = blockFor(key);
    const stop = () => {
      if (timer) clearInterval(timer);
      timer = undefined;
      unsubscribe?.();
      unsubscribe = undefined;
    };
    let timer: ReturnType<typeof setInterval> | undefined;
    let unsubscribe: (() => void) | undefined;
    const current: Session = {
      block,
      startTop: topOf(block[0]),
      dy: 0,
      scroll: 0,
      startOffset: page?.offset() ?? 0,
      moveY: pageY,
      insert: latest.current.keys.indexOf(block[0]),
      before: latest.current.keys.slice(latest.current.keys.indexOf(block[block.length - 1]) + 1),
      frame: null,
      settling: false,
      stop,
    };
    session.current = current;
    targets.current.clear();
    grabbing(true);
    haptics.select();
    setDrag({ block, settling: false });
    if (!page) return;
    // The page scrolled (by us or by the person): the rows moved under the finger
    const scrolled = () => {
      current.scroll = page.offset() - current.startOffset;
      update();
    };
    // While the finger is near the top or bottom edge the page keeps scrolling that way, faster the nearer it is
    const tick = () => {
      const frame = current.frame;
      if (!frame) return;
      const fromTop = current.moveY - frame.top;
      const fromBottom = frame.top + frame.height - current.moveY;
      let step = 0;
      if (fromTop < edge) step = -Math.min(1, (edge - fromTop) / edge) * fastest;
      else if (fromBottom < edge) step = Math.min(1, (edge - fromBottom) / edge) * fastest;
      if (step) page.scrollTo(Math.max(0, page.offset() + step));
    };
    page.frame().then((frame) => {
      if (session.current !== current || current.settling) return;
      current.frame = frame;
      unsubscribe = page.subscribe(scrolled);
      timer = setInterval(tick, 16);
    });
  }

  /** Where the held block lands in the list as it is now: rows may have come or gone since it was worked out. */
  function landing(current: Session) {
    const { keys: list } = latest.current;
    const block = current.block.filter((key) => list.includes(key));
    const others = list.filter((key) => !block.includes(key));
    const next = current.before.find((key) => others.includes(key));
    const insert = snap(block, others, next === undefined ? others.length : others.indexOf(next));
    return { block, others, insert, moved: block.length > 0 && insert !== list.indexOf(block[0]) };
  }

  function finish() {
    const current = session.current;
    if (!current || current.settling) return;
    current.settling = true;
    current.stop();
    haptics.tap();
    const done = () => {
      session.current = null;
      grabbing(false);
      // Worked out again: leaving the field that was being typed in may have taken a row away while it settled
      const { block, insert, moved } = landing(current);
      // In the same update as the new order, so the rows lose their offsets in the very frame they move to their places
      if (moved) latest.current.onMove(block, insert);
      setDrag(null);
    };
    const { block, others, insert } = landing(current);
    if (!block.length || latest.current.reduce) {
      done();
      return;
    }
    // Into the gap the others made for it
    const to = others.slice(0, insert).reduce((sum, key) => sum + heightOf(key), 0) - topOf(block[0]);
    setDrag({ block, settling: true });
    Animated.parallel(
      block.map((key) => Animated.timing(offsetOf(key), { toValue: to, duration: settle, easing: roomCurve, useNativeDriver: false })),
    ).start(() => done());
  }



  // One responder per row, kept for good: a render in the middle of a drag must not replace the one that has the touch
  const responders = useRef(new Map<string, ReturnType<typeof createHandle>>());

  function createHandle(key: string) {
    const responder = PanResponder.create({
      onStartShouldSetPanResponder: () => !session.current,
      onMoveShouldSetPanResponder: () => !session.current,
      // Once it has the row, a scroll view must not take it away
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (event) => start(key, event.nativeEvent.pageY),
      onPanResponderMove: (_event, state) => {
        const current = session.current;
        if (!current || current.settling || !current.block.includes(key)) return;
        current.dy = state.dy;
        current.moveY = state.moveY;
        update();
      },
      onPanResponderRelease: () => finish(),
      onPanResponderTerminate: () => finish(),
    });
    return {
      panHandlers: responder.panHandlers,
      /** One place up (-1) or down (1), for the arrow keys and screen readers. */
      moveBy: (direction: -1 | 1) => {
        if (session.current) return;
        const block = blockFor(key);
        const others = latest.current.keys.filter((other) => !block.includes(other));
        const here = latest.current.keys.indexOf(block[0]);
        const wanted = here + direction;
        if (wanted < 0 || wanted > others.length) return;
        const insert = snap(block, others, wanted);
        // Snapping may bring it back to where it was
        if (insert === here || (direction > 0 ? insert < here : insert > here)) return;
        latest.current.onMove(block, insert);
      },
    };
  }

  function handle(key: string) {
    let cached = responders.current.get(key);
    if (!cached) {
      cached = createHandle(key);
      responders.current.set(key, cached);
    }
    return { ...cached, active: drag?.block.includes(key) ?? false };
  }

  /** Props for the kit's `Animated.View` around a row: it is measured, and moved while a drag is on. */
  function row(key: string) {
    const dragged = drag?.block.includes(key) ?? false;
    const style: ViewStyle | null = drag
      ? { transform: [{ translateY: offsetOf(key) as unknown as number }], ...(dragged ? { zIndex: 1 } : null) }
      : null;
    return {
      onLayout: (event: LayoutChangeEvent) => {
        const height = event.nativeEvent.layout.height;
        if (heights.current.get(key) === height) return;
        heights.current.set(key, height);
        update();
      },
      collapsable: false,
      style,
    };
  }

  return {
    row,
    handle,
    /** Whether the row is held: its field shows lifted (`Lifted`). */
    lifted: (key: string) => (drag ? !drag.settling && drag.block.includes(key) : false),
    /** Whether the row is the one dragged, until it rests: a `Presence` item of it stacks over the others. */
    raised: (key: string) => drag?.block.includes(key) ?? false,
    dragging: drag !== null,
  };
}

type LiftedProps = {
  /** From `useReorder`'s `lifted(key)`. */
  on: boolean;
  children: ReactNode;
};

/**
 * Around the field of a row that can be dragged: while it is held, a shadow fades in under the field's own frame (not
 * under the space around it), and fades out as it is let go and settles into its place.
 */
export function Lifted({ on, children }: LiftedProps) {
  const still = useReduceMotionNow();
  const [lift] = useState(() => new Animated.Value(0));
  const at = useRef(0);
  useEffect(() => {
    const target = on ? 1 : 0;
    // An animation to where it already is isn't started (every row has one)
    if (at.current === target) return;
    at.current = target;
    if (still()) {
      lift.setValue(target);
      return;
    }
    Animated.timing(lift, { toValue: target, duration: on ? motion.fast : settle, easing: Easing.out(Easing.quad), useNativeDriver: Platform.OS !== 'web' }).start();
  }, [on, still, lift]);
  return (
    // While held its buttons (remove, the handle) stay shown on the web, where they otherwise show only on hover (`WebStyles`)
    <View {...(Platform.OS === 'web' && on ? ({ dataSet: { lifted: 'true' } } as object) : {})}>
      <Animated.View pointerEvents="none" style={[styles.plate, { opacity: lift }]} />
      <View style={styles.above}>{children}</View>
    </View>
  );
}

type HandleProps = {
  /** From `useReorder`'s `handle(key)`. */
  handle: ReturnType<ReturnType<typeof useReorder>['handle']>;
  /** Accessible name, e.g. "Move Flour". */
  label: string;
  moveUpLabel: string;
  moveDownLabel: string;
};

/**
 * The six dots that drag a row. Press and move (touch or mouse); with the keyboard on it the arrow keys move the row, and
 * a screen reader gets "move up" and "move down" actions.
 */
export function DragHandle({ handle, label, moveUpLabel, moveDownLabel }: HandleProps) {
  const web = Platform.OS === 'web';
  const keyboard = web
    ? {
        onKeyDown: ((event: { key: string; preventDefault: () => void }) => {
          if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
            event.preventDefault();
            handle.moveBy(event.key === 'ArrowUp' ? -1 : 1);
          }
        }) as never,
      }
    : {};
  return (
    <View
      {...handle.panHandlers}
      {...keyboard}
      focusable
      accessible
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityActions={[
        { name: 'moveUp', label: moveUpLabel },
        { name: 'moveDown', label: moveDownLabel },
      ]}
      onAccessibilityAction={(event) => handle.moveBy(event.nativeEvent.actionName === 'moveUp' ? -1 : 1)}
      style={[styles.handle, web ? ({ touchAction: 'none', cursor: handle.active ? 'grabbing' : 'grab' } as object) : null]}
    >
      <DragHandleIcon size={small.icon} color={colors.muted} />
    </View>
  );
}

const styles = StyleSheet.create({
  handle: { width: small.height, height: small.height, alignItems: 'center', justifyContent: 'center' },
  // The field's own shape (`TextField`'s frame), so the shadow starts at its edge
  plate: { ...StyleSheet.absoluteFill, borderRadius: radius.small, backgroundColor: colors.surface, ...shadow.raised },
  // On Android elevation decides what is drawn on top: the field stays over its plate (without a background, no shadow of its own)
  above: Platform.OS === 'android' ? { elevation: shadow.raised.elevation } : {},
});

export type { GestureResponderHandlers };

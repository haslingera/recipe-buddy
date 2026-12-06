import { useLayoutEffect, useRef, useState, type ComponentRef } from 'react';
import { PanResponder, Platform, StyleSheet, View, type GestureResponderHandlers, type ViewStyle } from 'react-native';

import { colors, shadow } from '@/theme';

import { haptics } from './haptics';
import { DragHandleIcon } from './icons';
import { usePageScroll } from './scrollContext';
import { controlMetrics } from './size';

type Layout = { y: number; height: number };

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

type Drag = { block: string[]; dy: number; scroll: number; insert: number; layouts: Record<string, Layout> };

/** How near the edge of the page (px) the finger starts the page scrolling, and the fastest it goes (px per tick). */
const edge = 80;
const fastest = 16;

const glide = 250;
const small = controlMetrics('small');

/**
 * Reordering a list of rows by dragging a handle (or with the arrow keys on the handle, or the move actions of a screen
 * reader). The dragged row follows the finger while the others glide out of the way to show where it will land; the list
 * itself only changes when it is dropped, through `onMove`. Rows can be of any height, and several rows can move as one.
 * Spread `row(key)` on a view that wraps each row and give `handle(key)` to its `DragHandle`.
 */
export function useReorder({ keys, blockOf, canDropAt, onMove }: Options) {
  const [drag, setDrag] = useState<Drag | null>(null);
  const page = usePageScroll();
  const views = useRef(new Map<string, ComponentRef<typeof View>>());
  const latest = useRef({ keys, blockOf, canDropAt, onMove });
  useLayoutEffect(() => {
    latest.current = { keys, blockOf, canDropAt, onMove };
  });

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

  function measureAll(): Promise<Record<string, Layout>> {
    return Promise.all(
      latest.current.keys.map(
        (key) =>
          new Promise<[string, Layout]>((resolve) => {
            const view = views.current.get(key);
            if (!view) return resolve([key, { y: 0, height: 0 }]);
            view.measureInWindow((_x: number, y: number, _width: number, height: number) => resolve([key, { y, height }]));
          }),
      ),
    ).then((entries) => Object.fromEntries(entries));
  }

  function place(block: string[], dy: number, layouts: Record<string, Layout>): number {
    const others = latest.current.keys.filter((key) => !block.includes(key));
    const first = layouts[block[0]];
    const last = layouts[block[block.length - 1]];
    const center = (first.y + last.y + last.height) / 2 + dy;
    const wanted = others.filter((key) => layouts[key].y + layouts[key].height / 2 < center).length;
    return snap(block, others, wanted);
  }

  // One responder per row, kept for good: a render in the middle of a drag must not replace the one that has the touch
  const responders = useRef(new Map<string, ReturnType<typeof createHandle>>());

  function createHandle(key: string) {
    const gesture = { dy: 0, moveY: 0, startOffset: 0, frame: null as { top: number; height: number } | null, started: false, ending: false };
    let timer: ReturnType<typeof setInterval> | undefined;
    let unsubscribe: (() => void) | undefined;
    const stop = () => {
      if (timer) clearInterval(timer);
      timer = undefined;
      unsubscribe?.();
      unsubscribe = undefined;
    };
    // The page scrolled (by us or by the person): the rows moved under the finger, so where the block lands is worked out again
    const scrolled = () => {
      if (!page) return;
      const scroll = page.offset() - gesture.startOffset;
      setDrag((current) => {
        if (!current || current.scroll === scroll) return current;
        const insert = place(current.block, gesture.dy + scroll, current.layouts);
        if (insert !== current.insert) haptics.select();
        return { ...current, scroll, insert };
      });
    };
    // While the finger is near the top or bottom edge the page keeps scrolling that way, faster the nearer it is
    const tick = () => {
      const frame = gesture.frame;
      if (!page || !frame) return;
      const fromTop = gesture.moveY - frame.top;
      const fromBottom = frame.top + frame.height - gesture.moveY;
      let step = 0;
      if (fromTop < edge) step = -Math.min(1, (edge - fromTop) / edge) * fastest;
      else if (fromBottom < edge) step = Math.min(1, (edge - fromBottom) / edge) * fastest;
      if (step) page.scrollTo(Math.max(0, page.offset() + step));
    };
    const responder = PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      // Once it has the row, a scroll view must not take it away
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (event) => {
        gesture.dy = 0;
        gesture.moveY = event.nativeEvent.pageY;
        gesture.ending = false;
        gesture.startOffset = page?.offset() ?? 0;
        const block = blockFor(key);
        measureAll().then((layouts) => {
          if (gesture.ending) return;
          gesture.started = true;
          haptics.select();
          setDrag({ block, dy: gesture.dy, scroll: 0, insert: place(block, gesture.dy, layouts), layouts });
          if (page) {
            page.frame().then((frame) => {
              gesture.frame = frame;
              if (gesture.ending) return;
              unsubscribe = page.subscribe(scrolled);
              timer = setInterval(tick, 16);
            });
          }
        });
      },
      onPanResponderMove: (_event, state) => {
        gesture.dy = state.dy;
        gesture.moveY = state.moveY;
        setDrag((current) => {
          if (!current) return current;
          const insert = place(current.block, state.dy + current.scroll, current.layouts);
          if (insert !== current.insert) haptics.select();
          return { ...current, dy: state.dy, insert };
        });
      },
      onPanResponderRelease: () => finish(),
      onPanResponderTerminate: () => finish(),
    });
    function finish() {
      gesture.ending = true;
      stop();
      setDrag((current) => {
        if (current) {
          const original = latest.current.keys.indexOf(current.block[0]);
          const moved = current.insert !== original;
          if (moved) setTimeout(() => latest.current.onMove(current.block, current.insert));
          haptics.tap();
        }
        return null;
      });
    }
    return {
      panHandlers: responder.panHandlers,
      /** One place up (-1) or down (1), for the arrow keys and screen readers. */
      moveBy: (direction: -1 | 1) => {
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

  function row(key: string) {
    let translate = 0;
    let dragged = false;
    if (drag) {
      const { block, dy, scroll, insert, layouts } = drag;
      dragged = block.includes(key);
      if (dragged) {
        translate = dy + scroll;
      } else {
        const others = keys.filter((other) => !block.includes(other));
        const original = keys.indexOf(block[0]);
        const at = others.indexOf(key);
        const first = layouts[block[0]];
        const last = layouts[block[block.length - 1]];
        const size = last.y + last.height - first.y;
        if (insert > original && at >= original && at < insert) translate = -size;
        else if (insert < original && at >= insert && at < original) translate = size;
      }
    }
    const style: ViewStyle & Record<string, unknown> = drag
      ? dragged
        ? { transform: [{ translateY: translate }], zIndex: 10, ...shadow.raised }
        : { transform: [{ translateY: translate }], transitionProperty: 'transform', transitionDuration: glide, transitionTimingFunction: 'ease-in-out' }
      : {};
    return {
      ref: (view: ComponentRef<typeof View> | null) => {
        if (view) views.current.set(key, view);
        else views.current.delete(key);
      },
      collapsable: false,
      style,
    };
  }

  return { row, handle, dragging: drag !== null };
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
});

export type { GestureResponderHandlers };

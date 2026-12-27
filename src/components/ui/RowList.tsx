import { startTransition, useEffect, useState, type ReactNode } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { rowRoom, spacing } from '@/theme';

import { Appear } from './Appear';
import { Divider } from './Divider';
import { usePageScroll } from './scrollContext';

type Props<T> = {
  items: T[];
  keyOf: (item: T) => string;
  /** `index` is the item's place in `items`, e.g. to stagger an entrance. */
  renderItem: (item: T, index: number) => ReactNode;
  /** Lets the rows come in one after the other, again whenever this changes (see `Appear`). */
  replay?: number;
  /**
   * The page's first block, of `MediaRow`s: the room above the first row's picture (the row's own and the list's) is
   * taken back, so the picture is where a first block's top is, the sheet's room under its edge.
   */
  flushTop?: boolean;
  /** The page's last block, of `MediaRow`s: the room under the last row's picture is taken back the same way, for the sheet's end. */
  flushEnd?: boolean;
};

// Only the first rows wait for each other, so a long list is not held back
function Entrance({ replay, index, children }: { replay?: number; index: number; children: ReactNode }) {
  if (replay === undefined) return <View>{children}</View>;
  return (
    <Appear replay={replay} delay={Math.min(index, 8) * 40}>
      {children}
    </Appear>
  );
}

/** About how tall a row is, until the first ones are laid out (a `MediaRow` with its hairline). */
const usualHeight = 73;
/** How far past the window's end rows are ready, in windows: a fling is hardly ever quicker. */
const ahead = 1.5;

/**
 * How many of a long list's rows are drawn: what the window shows at first, then the ones further down as the page
 * comes near them, and never fewer again (so scrolling back finds everything as it was). Drawing a few hundred rows
 * nobody sees yet held up the page for seconds on a phone. `rest` is the room of those not drawn, so the page is as
 * long as with all of them. Outside a page's scroll view, or when each row's entrance is played, all are drawn.
 */
function useRowsDrawn(count: number, all: boolean) {
  const page = usePageScroll();
  const { height: window } = useWindowDimensions();
  const [rowHeight, setRowHeight] = useState(usualHeight);
  // What introduces the page only makes it a few rows more than needed
  const [reached, setReached] = useState(() => Math.ceil(window / usualHeight) + 2);
  const drawn = all || !page ? count : Math.min(count, reached);
  const waiting = drawn < count;

  useEffect(() => {
    if (!waiting || !page) return;
    const reach = () => {
      const next = Math.ceil((page.offset() + window * (1 + ahead)) / rowHeight) + 2;
      // In the background, so it never holds up the scroll that asked for it; a few at a time rather than one by one
      if (next > reached) startTransition(() => setReached(next + 6));
    };
    reach();
    return page.subscribe(reach);
  }, [waiting, page, window, rowHeight, reached]);

  return {
    drawn,
    rest: (count - drawn) * rowHeight,
    /** From the drawn rows' own height, so larger text counts too. */
    measure: (height: number) => {
      const each = height / drawn;
      if (waiting && each > 0 && Math.abs(each - rowHeight) > 1) setRowHeight(each);
    },
  };
}

/**
 * Rows without a frame, one below the other, with a hairline between two (none under the last: the sheet holds the list
 * together, and a line there only marks where it stops). Of a long list, the rows far down come as the page nears them.
 */
export function RowList<T>({ items, keyOf, renderItem, replay, flushTop, flushEnd }: Props<T>) {
  const { drawn, rest, measure } = useRowsDrawn(items.length, replay !== undefined);
  return (
    <View style={[flushTop && styles.flushTop, flushEnd && styles.flushEnd]}>
      <View onLayout={rest ? (event) => measure(event.nativeEvent.layout.height) : undefined}>
        {items.slice(0, drawn).map((item, index) => (
          // A row and the line under it arrive as one
          <Entrance key={keyOf(item)} replay={replay} index={index}>
            <View style={styles.item}>{renderItem(item, index)}</View>
            {index < items.length - 1 ? <Divider tight /> : null}
          </Entrance>
        ))}
      </View>
      {rest ? <View style={{ height: rest }} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  // Keeps the hover fill off the hairlines
  item: { paddingVertical: spacing.xs },
  // The list's room above a row and a `MediaRow`'s room around its picture
  flushEnd: { marginBottom: -rowRoom },
  flushTop: { marginTop: -(spacing.xs + spacing.s) },
});

import { startTransition, useEffect, useState, type ReactNode } from 'react';
import { StyleSheet, useWindowDimensions, View, type StyleProp, type ViewStyle } from 'react-native';

import { spacing } from '@/theme';

import { Appear } from './Appear';
import { Divider } from './Divider';
import { usePageScroll } from './scrollContext';
import { useWindowWidth } from './useCompact';

/** From this window width a list with `columns` has two rows side by side. */
const twoColumnsFrom = 900;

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
  /**
   * On a wide window (from 900px) two rows side by side, read left to right; the last of an odd number, and so also a
   * single one, takes the whole width.
   */
  columns?: boolean;
};

// Only the first rows wait for each other, so a long list is not held back
function Entrance({ replay, index, style, children }: { replay?: number; index: number; style?: StyleProp<ViewStyle>; children: ReactNode }) {
  if (replay === undefined) return <View style={style}>{children}</View>;
  return (
    <Appear replay={replay} delay={Math.min(index, 8) * 40} style={style}>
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
 * long as with all of them. It counts in lines, of `perLine` rows side by side, so a line is never half there. Outside
 * a page's scroll view, or when each row's entrance is played, all are drawn.
 */
function useRowsDrawn(count: number, perLine: number, all: boolean) {
  const page = usePageScroll();
  const { height: window } = useWindowDimensions();
  const lines = Math.ceil(count / perLine);
  const [lineHeight, setLineHeight] = useState(usualHeight);
  // What introduces the page only makes it a few rows more than needed
  const [reached, setReached] = useState(() => Math.ceil(window / usualHeight) + 2);
  const drawn = all || !page ? lines : Math.min(lines, reached);
  const waiting = drawn < lines;

  useEffect(() => {
    if (!waiting || !page) return;
    const reach = () => {
      const next = Math.ceil((page.offset() + window * (1 + ahead)) / lineHeight) + 2;
      // In the background, so it never holds up the scroll that asked for it; a few at a time rather than one by one
      if (next > reached) startTransition(() => setReached(next + 6));
    };
    reach();
    return page.subscribe(reach);
  }, [waiting, page, window, lineHeight, reached]);

  return {
    drawn: Math.min(count, drawn * perLine),
    rest: (lines - drawn) * lineHeight,
    /** From the drawn rows' own height, so larger text counts too. */
    measure: (height: number) => {
      const each = height / drawn;
      if (waiting && each > 0 && Math.abs(each - lineHeight) > 1) setLineHeight(each);
    },
  };
}

/**
 * Rows without a frame, one below the other, with a hairline between two (none under the last: the sheet holds the list
 * together, and a line there only marks where it stops). With `columns`, two side by side on a wide window. Of a long
 * list, the rows far down come as the page nears them.
 */
export function RowList<T>({ items, keyOf, renderItem, replay, flushTop, columns = false }: Props<T>) {
  const two = useWindowWidth() >= twoColumnsFrom && columns;
  // Where the last line of rows starts: nothing under it gets a hairline
  const lastLine = two ? items.length - (items.length % 2 || 2) : items.length - 1;
  const { drawn, rest, measure } = useRowsDrawn(items.length, two ? 2 : 1, replay !== undefined);
  return (
    <View style={flushTop && styles.flushTop}>
      <View style={two && styles.two} onLayout={rest ? (event) => measure(event.nativeEvent.layout.height) : undefined}>
        {items.slice(0, drawn).map((item, index) => (
          // A row and the line under it arrive as one
          <Entrance key={keyOf(item)} replay={replay} index={index} style={two && styles.cell}>
            <View style={styles.item}>{renderItem(item, index)}</View>
            {index < lastLine ? (
              // Across the gap too, so two rows side by side share one line
              <View style={two && index % 2 === 0 && styles.acrossGap}>
                <Divider tight />
              </View>
            ) : null}
          </Entrance>
        ))}
      </View>
      {rest ? <View style={{ height: rest }} /> : null}
    </View>
  );
}

// Between two rows side by side: each row's hover fill reaches a little into it
const columnGap = spacing.xxl;

const styles = StyleSheet.create({
  two: { flexDirection: 'row', flexWrap: 'wrap', columnGap },
  // Two fit on a line and share it equally; one left alone on the last line grows to all of it
  cell: { flexBasis: '40%', flexGrow: 1, minWidth: 0 },
  acrossGap: { marginEnd: -columnGap },
  // Keeps the hover fill off the hairlines
  item: { paddingVertical: spacing.xs },
  // The list's room above a row and a `MediaRow`'s room around its picture
  flushTop: { marginTop: -(spacing.xs + spacing.s) },
});

import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { spacing } from '@/theme';

import { Appear } from './Appear';
import { Divider } from './Divider';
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

/**
 * Rows without a frame, one below the other, with a hairline between two (none under the last: the sheet holds the list
 * together, and a line there only marks where it stops). With `columns`, two side by side on a wide window.
 */
export function RowList<T>({ items, keyOf, renderItem, replay, flushTop, columns = false }: Props<T>) {
  const two = useWindowWidth() >= twoColumnsFrom && columns;
  // Where the last line of rows starts: nothing under it gets a hairline
  const lastLine = two ? items.length - (items.length % 2 || 2) : items.length - 1;
  return (
    <View style={[two && styles.two, flushTop && styles.flushTop]}>
      {items.map((item, index) => (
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

import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { spacing } from '@/theme';

type Props<T> = {
  items: T[];
  columns: number;
  keyOf: (item: T) => string;
  /** Roughly how tall an item will be, in pixels. It only decides which column the next item goes into. */
  estimateHeight: (item: T) => number;
  /** `index` is the item's place in `items`, e.g. to stagger an entrance in reading order. */
  renderItem: (item: T, index: number) => ReactNode;
};

/**
 * Columns of items of different heights, without the gaps a grid of rows leaves: each item goes into the column that
 * is shortest so far (the left one if equal), so the order still reads from left to right, top to bottom. Heights are
 * estimated up front, so nothing jumps after it shows. It draws every item, so it suits lists of a modest length.
 */
export function Masonry<T>({ items, columns, keyOf, estimateHeight, renderItem }: Props<T>) {
  const stacks = Array.from({ length: columns }, () => ({ height: 0, entries: [] as { item: T; index: number }[] }));
  items.forEach((item, index) => {
    const shortest = stacks.reduce((best, stack) => (stack.height < best.height ? stack : best));
    shortest.entries.push({ item, index });
    shortest.height += estimateHeight(item) + gap;
  });

  return (
    <View style={styles.row}>
      {stacks.map((stack, column) => (
        <View key={column} style={styles.column}>
          {stack.entries.map(({ item, index }) => (
            <View key={keyOf(item)}>{renderItem(item, index)}</View>
          ))}
        </View>
      ))}
    </View>
  );
}

const gap = spacing.m;

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start', gap },
  // Equal columns, whatever is in them
  column: { flex: 1, minWidth: 0, gap },
});

import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { spacing } from '@/theme';

import { Appear } from './Appear';
import { Divider } from './Divider';

type Props<T> = {
  items: T[];
  keyOf: (item: T) => string;
  /** `index` is the item's place in `items`, e.g. to stagger an entrance. */
  renderItem: (item: T, index: number) => ReactNode;
  /** Lets the rows come in one after the other, again whenever this changes (see `Appear`). */
  replay?: number;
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

/**
 * Rows without a frame, one below the other, with a hairline between two (none under the last: the sheet holds the list
 * together, and a line there only marks where it stops).
 */
export function RowList<T>({ items, keyOf, renderItem, replay }: Props<T>) {
  return (
    <View>
      {items.map((item, index) => (
        // A row and the line under it arrive as one
        <Entrance key={keyOf(item)} replay={replay} index={index}>
          <View style={styles.item}>{renderItem(item, index)}</View>
          {index < items.length - 1 ? <Divider tight /> : null}
        </Entrance>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  // Keeps the hover fill off the hairlines
  item: { paddingVertical: spacing.xs },
});

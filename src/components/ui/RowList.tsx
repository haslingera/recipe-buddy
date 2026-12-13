import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { spacing } from '@/theme';

import { Appear } from './Appear';
import { Divider } from './Divider';
import { useOnSheet } from './RoomyTitle';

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
 * Rows without a frame, one below the other, with a hairline under each (the last one too, so a short list reads as one).
 * A single row has none: there is nothing for the line to hold together. On a roomy page's sheet the last row has none
 * either: the sheet's paper holds the list together.
 */
export function RowList<T>({ items, keyOf, renderItem, replay }: Props<T>) {
  const onSheet = useOnSheet();
  return (
    <View>
      {items.map((item, index) => (
        // A row and the line under it arrive as one
        <Entrance key={keyOf(item)} replay={replay} index={index}>
          <View style={styles.item}>{renderItem(item, index)}</View>
          {items.length > 1 && !(onSheet && index === items.length - 1) ? <Divider tight /> : null}
        </Entrance>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  // Keeps the hover fill off the hairlines
  item: { paddingVertical: spacing.xs },
});

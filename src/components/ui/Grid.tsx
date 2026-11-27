import { Children, isValidElement, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { spacing } from '@/theme';

export type GridProps = {
  /** How many equal columns the full width is split into. */
  columns?: number;
  /** The space between two columns. */
  columnGap?: number;
  /** A wider space between the two halves, in every row (with an even number of columns). */
  middleGap?: number;
  /** The space between two rows. */
  rowGap?: number;
  /** `GridCell`s only. */
  children: ReactNode;
};

export type GridCellProps = {
  /** The column the cell starts in, counted from 1. */
  column: number;
  /** How many columns wide the cell is. */
  span: number;
  /** As tall as the tallest cell of its row, for content that fills it. Cells are only as tall as their content by default. */
  stretch?: boolean;
  children?: ReactNode;
};

/**
 * A column grid: every `GridCell` is placed by its start column and span, so cells in different rows share the same
 * column edges. A cell that starts left of where the previous one ended goes to the next row. On the web this is a CSS
 * grid (`Grid.web.tsx`); iOS and Android have no CSS grid, so here the same layout is built with flexbox: each cell a
 * share of the width with half a gap on both sides, and the empty columns before it as a margin.
 */
export function Grid({ columns = 6, columnGap = spacing.l, middleGap = columnGap, rowGap = spacing.l, children }: GridProps) {
  // What each side of the middle gives up on top of the usual half gap
  const middle = columns / 2;
  const extra = (middleGap - columnGap) / 2;
  const share = (count: number) => `${(count / columns) * 100}%` as const;
  // Split the cells into rows: a cell that starts left of where the previous one ended begins a new row
  const rows: ReactNode[][] = [];
  let next = Infinity;
  for (const cell of Children.toArray(children)) {
    if (!isValidElement<GridCellProps>(cell)) continue;
    const { column, span, stretch } = cell.props;
    if (column < next) {
      rows.push([]);
      next = 1;
    }
    const before = column - next;
    next = column + span;
    rows[rows.length - 1].push(
      <View
        key={cell.key}
        style={{
          width: share(span),
          alignSelf: stretch ? 'stretch' : undefined,
          marginLeft: before ? share(before) : undefined,
          paddingLeft: columnGap / 2 + (column === middle + 1 ? extra : 0),
          paddingRight: columnGap / 2 + (column + span - 1 === middle ? extra : 0),
        }}
      >
        {cell}
      </View>,
    );
  }
  return (
    <View style={{ rowGap }}>
      {rows.map((row, index) => (
        // Each row reaches out by half a gap on both sides, so the outer cells sit flush with the edges
        <View key={index} style={[styles.row, { marginHorizontal: -columnGap / 2 }]}>
          {row}
        </View>
      ))}
    </View>
  );
}

/** A cell of a `Grid`, from column `column` (counted from 1) across `span` columns. */
export function GridCell({ children }: GridCellProps) {
  return <>{children}</>;
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start' },
});

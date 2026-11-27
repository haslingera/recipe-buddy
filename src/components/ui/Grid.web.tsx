import { createContext, useContext } from 'react';
import { View, type ViewStyle } from 'react-native';

import { spacing } from '@/theme';

import type { GridCellProps, GridProps } from './Grid';

/** The last column before the extra middle track, or null without a wider middle gap. */
const MiddleContext = createContext<number | null>(null);

/**
 * A CSS grid on the web: `columns` equal columns, and every `GridCell` placed by its start column and span. A cell that
 * starts left of where the previous one ended goes to the next row. iOS and Android have no CSS grid; `Grid.tsx` lays
 * out the same props with flexbox there.
 */
export function Grid({ columns = 6, columnGap = spacing.l, middleGap = columnGap, rowGap = spacing.l, children }: GridProps) {
  // A wider middle is a track of its own between the halves. It has a column gap on each side, which count toward it
  const middle = middleGap > columnGap ? columns / 2 : null;
  const half = `repeat(${columns / 2}, minmax(0, 1fr))`;
  // react-native-web hands these on to the browser; React Native's own style types do not know them
  const style = {
    display: 'grid',
    gridTemplateColumns:
      middle === null ? `repeat(${columns}, minmax(0, 1fr))` : `${half} ${Math.max(0, middleGap - 2 * columnGap)}px ${half}`,
    columnGap,
    rowGap,
    alignItems: 'start',
  } as unknown as ViewStyle;
  return (
    <MiddleContext.Provider value={middle}>
      <View style={style}>{children}</View>
    </MiddleContext.Provider>
  );
}

/** A cell of a `Grid`, from column `column` (counted from 1) across `span` columns. */
export function GridCell({ column, span, stretch, children }: GridCellProps) {
  const middle = useContext(MiddleContext);
  // Columns after the middle are one track further on, because of the middle's own track
  const track = (number: number) => (middle !== null && number > middle ? number + 1 : number);
  const style = {
    gridColumn: `${track(column)} / ${track(column + span - 1) + 1}`,
    alignSelf: stretch ? 'stretch' : undefined,
  } as unknown as ViewStyle;
  return <View style={style}>{children}</View>;
}

export type { GridCellProps, GridProps };

import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { colors, radius } from '@/theme';

const size = radius.sheet;
// A square in the frame's color with a quarter circle cut out of its lower inner corner
const left = `M0 0H${size}A${size} ${size} 0 0 0 0 ${size}Z`;
const right = `M0 0H${size}V${size}A${size} ${size} 0 0 0 0 0Z`;
// The same for the sheet's end: cut out of the upper inner corner
// and a pixel longer, down over the frame under it, so no seam shows between them
const endSize = size + 1;
const endLeft = `M0 ${endSize}H${size}V${size}A${size} ${size} 0 0 1 0 0Z`;
const endRight = `M${size} ${endSize}H0V${size}A${size} ${size} 0 0 0 ${size} 0Z`;

/**
 * The sheet's top corners, kept round where its edge has scrolled under a bar: two small squares in the frame's color,
 * each with a quarter circle cut out, at the window's sides. Put it at the bar's bottom edge, over the page (`Screen`
 * does, and `ShrinkingTitle` hangs it under its band). While the sheet's own edge is there it matches it exactly. `end`
 * is the two bottom corners, over the frame under the sheet's end (`SheetEnd`).
 */
export function SheetCorners({ top = 0, end = false }: { top?: number; end?: boolean }) {
  return (
    <View pointerEvents="none" style={[styles.row, { top }, end && styles.end]} aria-hidden>
      <Svg width={size} height={end ? endSize : size}>
        <Path d={end ? endLeft : left} fill={colors.frame} />
      </Svg>
      <Svg width={size} height={end ? endSize : size}>
        <Path d={end ? endRight : right} fill={colors.frame} />
      </Svg>
    </View>
  );
}

SheetCorners.size = size;

const styles = StyleSheet.create({
  end: { height: endSize },
  row: { position: 'absolute', left: 0, right: 0, height: size, flexDirection: 'row', justifyContent: 'space-between' },
});

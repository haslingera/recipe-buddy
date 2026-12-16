import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { colors, radius } from '@/theme';

const size = radius.large;
// A square in the frame's color with a quarter circle cut out of its lower inner corner
const left = `M0 0H${size}A${size} ${size} 0 0 0 0 ${size}Z`;
const right = `M0 0H${size}V${size}A${size} ${size} 0 0 0 0 0Z`;

/**
 * The sheet's top corners, kept round where its edge has scrolled under a bar: two small squares in the frame's color,
 * each with a quarter circle cut out, at the window's sides. Put it at the bar's bottom edge, over the page (`Screen`
 * does, and `ShrinkingTitle` hangs it under its band). While the sheet's own edge is there it matches it exactly.
 */
export function SheetCorners({ top = 0 }: { top?: number }) {
  return (
    <View pointerEvents="none" style={[styles.row, { top }]} aria-hidden>
      <Svg width={size} height={size}>
        <Path d={left} fill={colors.frame} />
      </Svg>
      <Svg width={size} height={size}>
        <Path d={right} fill={colors.frame} />
      </Svg>
    </View>
  );
}

SheetCorners.size = size;

const styles = StyleSheet.create({
  row: { position: 'absolute', left: 0, right: 0, height: size, flexDirection: 'row', justifyContent: 'space-between' },
});

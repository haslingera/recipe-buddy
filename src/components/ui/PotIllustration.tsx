import { View } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

import { colors } from '@/theme';

type Props = {
  /** Width in points; the height follows the drawing's proportions. */
  width?: number;
};

const viewBox = { x: 15, y: 5, width: 190, height: 165 };

/**
 * A steaming cooking pot on a soft blob, in muted tones so it doesn't compete with a primary button
 * below it. Decorative, so screen readers skip it.
 */
export function PotIllustration({ width = 200 }: Props) {
  const height = (width * viewBox.height) / viewBox.width;

  return (
    // Hidden on a wrapper: on the web react-native-svg would pass the prop on unchanged
    <View aria-hidden>
      <Svg width={width} height={height} viewBox={`${viewBox.x} ${viewBox.y} ${viewBox.width} ${viewBox.height}`}>
        <Path
          d="M30 120 C 20 70, 70 30, 120 38 C 175 46, 205 85, 190 128 C 178 160, 120 170, 80 162 C 45 156, 35 140, 30 120 Z"
          fill={colors.track}
        />
        <Circle cx={40} cy={48} r={4} fill={colors.borderStrong} />
        <Circle cx={188} cy={40} r={3} fill={colors.peach} />
        <Circle cx={198} cy={148} r={4} fill={colors.peach} />
        {/* Steam */}
        <Path d="M88 52 C 80 42, 96 34, 88 22" stroke={colors.borderStrong} strokeWidth={4} strokeLinecap="round" fill="none" />
        <Path d="M110 46 C 102 34, 120 26, 110 12" stroke={colors.borderStrong} strokeWidth={4} strokeLinecap="round" fill="none" />
        <Path d="M132 52 C 124 42, 140 34, 132 22" stroke={colors.borderStrong} strokeWidth={4} strokeLinecap="round" fill="none" />
        {/* Lid */}
        <Rect x={56} y={70} width={108} height={14} rx={7} fill={colors.borderStrong} />
        <Circle cx={110} cy={64} r={7} fill={colors.borderStrong} />
        {/* Pot with handles */}
        <Path d="M62 84 H158 V128 C158 144 146 150 132 150 H88 C74 150 62 144 62 128 Z" fill={colors.peach} />
        <Rect x={44} y={94} width={22} height={10} rx={5} fill={colors.borderStrong} />
        <Rect x={154} y={94} width={22} height={10} rx={5} fill={colors.borderStrong} />
        <Path d="M76 100 H144" stroke={colors.surface} strokeOpacity={0.6} strokeWidth={3} strokeLinecap="round" />
      </Svg>
    </View>
  );
}

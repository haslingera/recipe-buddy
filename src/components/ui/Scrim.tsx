import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { colors } from '@/theme';

/**
 * A translucent fade in the page's color behind a docked Save button (`PageSubmit`). It fills the view it is put in, from
 * that view's bottom edge to its top: at most 60% opaque, so the page stays visible as it scrolls on behind, and gone at
 * the top. `id` names the gradient, one per place it is used. (Behind the tabs and a docked line is a solid band instead.)
 */
export function Scrim({ id }: { id: string }) {
  return (
    <Svg width="100%" height="100%" preserveAspectRatio="none">
      <Defs>
        <LinearGradient id={id} x1="0" y1="1" x2="0" y2="0">
          <Stop offset="0" stopColor={colors.background} stopOpacity={0.6} />
          <Stop offset="0.48" stopColor={colors.background} stopOpacity={0.6} />
          <Stop offset="0.62" stopColor={colors.background} stopOpacity={0.4} />
          <Stop offset="1" stopColor={colors.background} stopOpacity={0} />
        </LinearGradient>
      </Defs>
      <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${id})`} />
    </Svg>
  );
}

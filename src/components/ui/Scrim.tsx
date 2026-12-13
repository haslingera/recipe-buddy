import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { useFloatingPaper } from './floating';

/**
 * The translucent fade in the page's color behind what floats at the bottom of the window (the tab bar, a docked Save
 * button): at most 60% opaque, so the page stays visible as it scrolls on behind, and gone at the top. It fills the
 * view it is put in, from that view's bottom edge to its top. `id` names the gradient, one per place it is used. With
 * `edge` it is the soft top edge of a band in the page's color instead: whole at the bottom, gone at the top (above a
 * row the page scrolls under, `DockedLine bar`).
 */
export function Scrim({ id, edge = false }: { id: string; edge?: boolean }) {
  // Over a roomy page's sheet it fades into the sheet's color
  const paper = useFloatingPaper();
  return (
    <Svg width="100%" height="100%" preserveAspectRatio="none">
      <Defs>
        <LinearGradient id={id} x1="0" y1="1" x2="0" y2="0">
          {edge
            ? [<Stop key="0" offset="0" stopColor={paper} stopOpacity={1} />, <Stop key="1" offset="1" stopColor={paper} stopOpacity={0} />]
            : [
                <Stop key="0" offset="0" stopColor={paper} stopOpacity={0.6} />,
                <Stop key="1" offset="0.48" stopColor={paper} stopOpacity={0.6} />,
                <Stop key="2" offset="0.62" stopColor={paper} stopOpacity={0.4} />,
                <Stop key="3" offset="1" stopColor={paper} stopOpacity={0} />,
              ]}
        </LinearGradient>
      </Defs>
      <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${id})`} />
    </Svg>
  );
}

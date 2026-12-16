import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { colors } from '@/theme';

/**
 * A fade in the page's color behind what floats at the bottom of the window. It fills the view it is put in, from that
 * view's bottom edge to its top. `id` names the gradient, one per place it is used.
 *
 * - By default it is translucent (a docked Save button): at most 60% opaque, so the page stays visible as it scrolls on
 *   behind, and gone at the top.
 * - With `fade` (behind the tab bar, a share of its height) it is whole except for that share at its top, so nothing of
 *   the page shows behind the tabs, and over that share it eases out to nothing, so it has no edge.
 * - With `edge` it is the soft top edge of a band in the page's color: whole at the bottom, gone at the top (above a
 *   row the page scrolls under, `DockedLine bar`).
 */
export function Scrim({ id, edge = false, fade }: { id: string; edge?: boolean; fade?: number }) {
  return (
    <Svg width="100%" height="100%" preserveAspectRatio="none">
      <Defs>
        <LinearGradient id={id} x1="0" y1="1" x2="0" y2="0">
          {edge
            ? [<Stop key="0" offset="0" stopColor={colors.background} stopOpacity={1} />, <Stop key="1" offset="1" stopColor={colors.background} stopOpacity={0} />]
            : fade !== undefined
              ? easedStops(1 - fade)
              : [
                  <Stop key="0" offset="0" stopColor={colors.background} stopOpacity={0.6} />,
                  <Stop key="1" offset="0.48" stopColor={colors.background} stopOpacity={0.6} />,
                  <Stop key="2" offset="0.62" stopColor={colors.background} stopOpacity={0.4} />,
                  <Stop key="3" offset="1" stopColor={colors.background} stopOpacity={0} />,
                ]}
        </LinearGradient>
      </Defs>
      <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${id})`} />
    </Svg>
  );
}

// Down from the fade's top (its share of the fade) and how opaque it is there: an ease, so it starts without an edge
const ease: [number, number][] = [
  [0, 0],
  [0.26, 0.25],
  [0.58, 0.6],
  [0.84, 0.9],
  [1, 1],
];

/** Whole from the bottom up to `whole` (a share of the height), then eased out to nothing at the top. */
function easedStops(whole: number) {
  const fade = 1 - whole;
  return [
    <Stop key="base" offset="0" stopColor={colors.background} stopOpacity={1} />,
    ...[...ease].reverse().map(([down, opacity]) => (
      <Stop key={down} offset={String(whole + fade * (1 - down))} stopColor={colors.background} stopOpacity={opacity} />
    )),
  ];
}

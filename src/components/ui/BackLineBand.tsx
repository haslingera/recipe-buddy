import { useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { backLine, colors, contentEdge, shrinkingTitle } from '@/theme';

import { BackLine, type BackStep } from './BackLine';
import { SheetCorners } from './SheetCorners';
import { useAlongScroll } from './ShrinkingTitle';
import { Animated } from './animated';
import { useCompact, useWindowWidth } from './useCompact';

/**
 * Where the back-to line is (`backLineSize`): its row `top` under the status bar; the band behind it ends at the row's
 * text at rest (`rest`) and, along the first `grow` of the page's scroll, grows into the tab pages' bar (`bar`), the row
 * rising by `rise` so it stays in the bar's middle.
 */
export function useBackLineSize() {
  const { top: safe } = useSafeAreaInsets();
  const compact = useCompact();
  const top = compact ? backLine.top : backLine.wideTop;
  const bar = compact ? shrinkingTitle.bar : shrinkingTitle.wideBar;
  const rest = top + backLine.textBottom;
  return {
    safe,
    top,
    bar,
    rest,
    grow: bar - rest,
    rise: top + backLine.row / 2 - bar / 2,
    /** Under the band at rest: the page's title, or a recipe's photo there instead. */
    title: compact ? backLine.title : backLine.wideTitle,
    photo: compact ? backLine.photo : backLine.widePhoto,
  };
}

/**
 * The top of a page deeper than a tab (`Screen header`): the back-to line (`BackLine`) pinned under the status bar on
 * a band of the frame, which grows into the tab pages' bar along the first few pixels of the page's scroll, so the page
 * slides under it instead of being cut off right under the line; the sheet's corners hang under it. The page's name
 * joins the line once its title has gone under the band (`joined`).
 *
 * Render it over the page's scroll view, whose content starts `rest` down. `scrollY` is the page's scroll (or, on the
 * web, `timeline` its named scroll timeline). `width` is the content's column, to start the line on its edge.
 */
export function BackLineBand({
  steps,
  current,
  joined,
  trailing,
  joinedTrailing,
  scrollY,
  timeline,
  width,
}: {
  steps: BackStep[];
  current: string;
  joined: boolean;
  trailing?: ReactNode;
  joinedTrailing?: ReactNode;
  scrollY: Animated.Value;
  timeline: string | null;
  width: number;
}) {
  const { safe, top, bar, grow, rise } = useBackLineSize();
  const windowWidth = useWindowWidth();
  const [measured, setOuter] = useState(0);
  const outer = measured || windowWidth;
  // The content's edge in the page's scroll view, which may be narrower than the band
  const edge = (outer - (width || outer)) / 2 + contentEdge(width || outer);

  const fillRef = useRef<ComponentRef<typeof View>>(null);
  const rowRef = useRef<ComponentRef<typeof View>>(null);
  useAlongScroll(fillRef, timeline, `line-fill-${grow}`, `from { transform: translateY(${-grow}px); } to { transform: translateY(0); }`, 0, grow);
  useAlongScroll(rowRef, timeline, `line-row-${rise}`, `to { transform: translateY(${-rise}px); }`, 0, grow);
  const css = timeline !== null;
  const along = (from: number, to: number) => scrollY.interpolate({ inputRange: [0, grow], outputRange: [from, to], extrapolate: 'clamp' });

  return (
    <View style={[styles.top, { height: safe + bar }]} pointerEvents="box-none" onLayout={(event) => setOuter(event.nativeEvent.layout.width)}>
      <Animated.View
        ref={fillRef}
        style={[styles.fill, { height: safe + bar }, css ? { transform: [{ translateY: -grow }] } : { transform: [{ translateY: along(-grow, 0) }] }]}
      >
        <SheetCorners top={safe + bar} />
      </Animated.View>
      <Animated.View
        ref={rowRef}
        pointerEvents="box-none"
        style={[styles.row, { top: safe + top, left: edge, right: edge }, !css && { transform: [{ translateY: along(0, -rise) }] }]}
      >
        <BackLine steps={steps} current={current} joined={joined} trailing={trailing} joinedTrailing={joinedTrailing} />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  top: { position: 'absolute', top: 0, left: 0, right: 0 },
  fill: { position: 'absolute', top: 0, left: 0, right: 0, backgroundColor: colors.frame },
  row: { position: 'absolute' },
});

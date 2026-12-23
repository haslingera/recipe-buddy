import { useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { backLine, colors, contentEdge, shrinkingTitle } from '@/theme';

import { useAlongScroll } from './alongScroll';
import { Animated } from './animated';
import { BackLine, type BackStep } from './BackLine';
import { SheetCorners } from './SheetCorners';
import { useCompact, useWindowWidth } from './useCompact';

/**
 * Where the back-to line is (`backLineSize`): its row `top` under the status bar, in the middle of a bar as tall as the
 * tab pages' (`bar`). Nothing of it moves or grows with the page's scroll.
 */
export function useBackLineSize() {
  const { top: safe } = useSafeAreaInsets();
  const compact = useCompact();
  const top = compact ? backLine.top : backLine.wideTop;
  const bar = compact ? shrinkingTitle.bar : shrinkingTitle.wideBar;
  return {
    safe,
    top,
    bar,
  };
}

/**
 * The top of a page deeper than a tab (`Screen header`): the back-to line (`BackLine`) pinned under the status bar on
 * a bar of the frame's color, as tall as the tab pages' from the start, so the page slides under it instead of being cut
 * off right under the line; the sheet's corners hang under it. The page's name joins the line once its title has gone
 * under the bar (`joined`).
 *
 * Render it over the page's scroll view, whose content starts under it. `width` is the content's column, to start the line on its edge.
 */
export function BackLineBand({
  steps,
  current,
  joined,
  trailing,
  joinedTrailing,
  joinedMenu,
  width,
  clearUntil,
  scrollY,
  timeline,
}: {
  steps: BackStep[];
  current: string;
  joined: boolean;
  trailing?: ReactNode;
  joinedTrailing?: ReactNode;
  joinedMenu?: ReactNode;
  width: number;
  /**
   * The bar covers nothing until the page has scrolled this far, when its title has faded: a button on the title's
   * line, taller than it, reaches a little into the bar at rest. 0 covers from the start (a photo under the line).
   */
  clearUntil: number;
  scrollY: Animated.Value;
  timeline: string | null;
}) {
  const fillRef = useRef<ComponentRef<typeof View>>(null);
  useAlongScroll(fillRef, clearUntil ? timeline : null, 'line-fill', 'from { opacity: 0; } to { opacity: 1; }', clearUntil, clearUntil + 4);
  // Along the browser's timeline it is clear from the start too: on a page too short to scroll the timeline never runs
  const clear = timeline ? 0 : scrollY.interpolate({ inputRange: [clearUntil, clearUntil + 4], outputRange: [0, 1], extrapolate: 'clamp' });
  const { safe, top, bar } = useBackLineSize();
  const windowWidth = useWindowWidth();
  const [measured, setOuter] = useState(0);
  const outer = measured || windowWidth;
  // The content's edge in the page's scroll view, which may be narrower than the band
  const edge = (outer - (width || outer)) / 2 + contentEdge(width || outer);

  return (
    <View style={[styles.top, { height: safe + bar }]} pointerEvents="box-none" onLayout={(event) => setOuter(event.nativeEvent.layout.width)}>
      <Animated.View ref={fillRef} pointerEvents="none" style={[styles.fill, { height: safe + bar }, clearUntil > 0 && { opacity: clear }]}>
        <SheetCorners top={safe + bar} />
      </Animated.View>
      <View pointerEvents="box-none" style={[styles.row, { top: safe + top, left: edge, right: edge }]}>
        <BackLine steps={steps} current={current} joined={joined} trailing={trailing} joinedTrailing={joinedTrailing} joinedMenu={joinedMenu} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  top: { position: 'absolute', top: 0, left: 0, right: 0 },
  fill: { position: 'absolute', top: 0, left: 0, right: 0, backgroundColor: colors.frame },
  row: { position: 'absolute' },
});

import { useEffect, useRef, useState, type ComponentRef, type ReactNode, type RefObject } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, contentEdge, controlHeight, shrinkingTitle, spacing, textStyles, titlePlace } from '@/theme';

import { useAlongScroll } from './alongScroll';
import { LargeTitle, type TitleMenu } from './CollapsingTitle';
import { Text } from './Text';
import { Animated } from './animated';
import { useCompact, useWindowWidth } from './useCompact';
import { SheetCorners } from './SheetCorners';

/** What a tab's own page shows at its top (`Screen shrinkingTitle`). */
export type ShrinkingTitleProps = {
  title: string;
  /** Makes the title a button that opens a choice (the overview's sets of recipes). */
  menu?: TitleMenu;
  /** Right after the title (the grocery list's "⋯", the add button); it follows the title's end as the title shrinks. */
  trailing?: ReactNode;
  /** `trailing` stands at the line's far end instead and stays there (the selection's Select all and Cancel, Just cook's Back and Next). */
  trailingAtEnd?: boolean;
  /** Shown at the bar's size whatever the scroll (a phone while selecting: the count beside Select all and Cancel). */
  small?: boolean;
};

/**
 * Where the shrinking title is. At rest the large title is where a title under a back-to line is (`titlePlace`; `band` in
 * all); scrolling by `fold` takes the band down to the bar, the
 * title rising by `rise` as it shrinks, so it ends centred in the bar.
 */
export function useShrinkingTitleSize() {
  const { top: safe } = useSafeAreaInsets();
  const compact = useCompact();
  const width = useWindowWidth();
  const bar = compact ? shrinkingTitle.bar : shrinkingTitle.wideBar;
  const place = titlePlace(width);
  const band = place.top + textStyles.title.lineHeight + place.under;
  // The title's middle, from where it is at rest to the middle of the bar
  const rise = place.top + (textStyles.title.lineHeight - bar) / 2;
  return { safe, titleTop: place.top, band, fold: band - bar, rise, top: safe + band };
}

/**
 * Whether the browser can run an animation along a scroll it is not inside (`animation-timeline` with a named scroll
 * timeline and `timeline-scope`). Then the browser moves the title in the same frame as the page; moved from the scroll
 * events instead, it trails the page by a frame or more on a phone, whose browser scrolls on its own.
 */
export const shrinkInBrowser =
  Platform.OS === 'web' &&
  typeof CSS !== 'undefined' &&
  typeof CSS.supports === 'function' &&
  CSS.supports('animation-timeline', '--a') &&
  CSS.supports('timeline-scope', '--a');

let timelines = 0;

/**
 * On the web where `shrinkInBrowser`: names the page's scroll as a timeline the bar's parts can follow. Put `scope` on
 * a view that holds both the scroll view and the bar, and `scroller` on the scroll view.
 */
export function useScrollTimeline(scope: RefObject<unknown>, scroller: RefObject<unknown>) {
  const [name] = useState(() => `--page-scroll-${++timelines}`);
  useEffect(() => {
    if (!shrinkInBrowser) return;
    const outer = scope.current as HTMLElement | null;
    const scroll = scroller.current as { getScrollableNode?: () => HTMLElement } | HTMLElement | null;
    const node = (scroll && 'getScrollableNode' in scroll && scroll.getScrollableNode?.()) || (scroll as HTMLElement | null);
    if (!outer?.style || !node?.style) return;
    outer.style.setProperty('timeline-scope', name);
    node.style.setProperty('scroll-timeline', `${name} block`);
  }, [scope, scroller, name]);
  return shrinkInBrowser ? name : null;
}


/**
 * The top of a tab's own page: the large title, which shrinks into the bar as the page scrolls, following it and never
 * snapping. The band under the status bar shrinks as fast as the page rises, so the page's first line stays against
 * it, and the title rises with it, ending centred in the bar. The band is the frame's color, and
 * the sheet's corners hang under it (`SheetCorners`), so they stay round as the sheet scrolls on under the bar. What is
 * at the end of its line stays there.
 *
 * Render it over the page's scroll view, whose content starts `top` down. `scrollY` is the page's scroll (or, on the
 * web, `timeline` its named scroll timeline). `width` is the content's column, to start the title on its edge.
 */
export function ShrinkingTitle({
  title,
  menu,
  trailing,
  trailingAtEnd = false,
  small: alwaysSmall = false,
  scrollY,
  timeline,
  width,
}: ShrinkingTitleProps & { scrollY: Animated.Value; timeline: string | null; width: number }) {
  const { safe, titleTop, band, fold, rise } = useShrinkingTitleSize();
  // The window's width until the bar's own is measured, so the title is drawn with the page's first frame
  const windowWidth = useWindowWidth();
  const [measured, setOuter] = useState(0);
  const outer = measured || windowWidth;
  const small = shrinkingTitle.smallTitle / textStyles.title.fontSize;
  // The content's edge in the page's scroll view, which may be narrower than the band
  const edge = (outer - (width || outer)) / 2 + contentEdge(width || outer);

  const along = (to: number) => scrollY.interpolate({ inputRange: [0, fold], outputRange: [0, to], extrapolate: 'clamp' });
  const fillRef = useRef<ComponentRef<typeof View>>(null);
  const rowRef = useRef<ComponentRef<typeof View>>(null);
  const titleRef = useRef<ComponentRef<typeof View>>(null);
  // What follows the title moves left as the title shrinks towards its start, so it stays right beside it
  const [titleWidth, setTitleWidth] = useState(0);
  const shift = alwaysSmall || trailingAtEnd ? 0 : -Math.round((1 - small) * titleWidth);
  const f = Math.round(fold);
  useAlongScroll(fillRef, timeline, `shrink-fill-${f}`, `to { transform: translateY(${-fold}px); }`, 0, fold);
  useAlongScroll(rowRef, timeline, `shrink-row-${f}-${Math.round(rise)}`, `to { transform: translateY(${-rise}px); }`, 0, fold);
  const s = Math.round(small * 1000);
  useAlongScroll(titleRef, alwaysSmall ? null : timeline, `shrink-title-${s}`, `to { transform: scale(${small}); }`, 0, fold);
  const css = timeline !== null;

  return (
    <View style={[styles.top, { height: safe + band }]} pointerEvents="box-none" onLayout={(event) => setOuter(event.nativeEvent.layout.width)}>
      {/* The bar's background: it rises with the page, so it ends where the sheet's edge is, its corners under it */}
      <Animated.View ref={fillRef} style={[styles.fill, { height: safe + band }, !css && { transform: [{ translateY: along(-fold) }] }]}>
        <SheetCorners top={safe + band} />
      </Animated.View>
    <Animated.View
        ref={rowRef}
        style={[
          styles.row,
          { top: safe + titleTop + textStyles.title.lineHeight / 2 - controlHeight / 2, left: edge, right: edge },
          !css && { transform: [{ translateY: along(-rise) }] },
        ]}
        pointerEvents="box-none"
      >
        <Animated.View
          ref={titleRef}
          onLayout={(event) => setTitleWidth(event.nativeEvent.layout.width)}
          style={[
            styles.title,
            !alwaysSmall &&
              !css && { transform: [{ scale: scrollY.interpolate({ inputRange: [0, fold], outputRange: [1, small], extrapolate: 'clamp' }) }] },
          ]}
        >
          {alwaysSmall ? (
            <Text variant="barTitle" accessibilityRole="header" numberOfLines={1}>
              {title}
            </Text>
          ) : (
            <LargeTitle title={title} watch={false} menu={menu} oneLine />
          )}
        </Animated.View>
        {trailing ? (
          <Trailing shift={shift} fold={fold} scrollY={scrollY} timeline={alwaysSmall ? null : timeline} css={css} atEnd={trailingAtEnd}>
            {trailing}
          </Trailing>
        ) : null}
      </Animated.View>
    </View>
  );
}

/**
 * What follows the title, moving by `shift` along the scroll. A component of its own, so it takes up the movement
 * whenever it comes: the grocery list's "⋯" is only there once something is on the list, after the title.
 */
function Trailing({
  shift,
  fold,
  scrollY,
  timeline,
  css,
  atEnd,
  children,
}: {
  shift: number;
  fold: number;
  scrollY: Animated.Value;
  timeline: string | null;
  css: boolean;
  atEnd: boolean;
  children: ReactNode;
}) {
  const ref = useRef<ComponentRef<typeof View>>(null);
  useAlongScroll(ref, timeline, `shrink-trailing-${-shift}`, `to { transform: translateX(${shift}px); }`, 0, fold);
  const moves = !css && shift !== 0;
  return (
    <Animated.View
      ref={ref}
      style={[atEnd && styles.atEnd, moves && { transform: [{ translateX: scrollY.interpolate({ inputRange: [0, fold], outputRange: [0, shift], extrapolate: 'clamp' }) }] }]}
    >
      {children}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  top: { position: 'absolute', top: 0, left: 0, right: 0 },
  fill: { position: 'absolute', top: 0, left: 0, right: 0, backgroundColor: colors.frame },
  // What follows the title sits right after it, as beside a title in the content (`LargeTitle trailing`)
  row: { position: 'absolute', height: controlHeight, flexDirection: 'row', alignItems: 'center', gap: spacing.s },
  atEnd: { marginStart: 'auto' },
  // It shrinks towards the line's start
  title: { flexShrink: 1, minWidth: 0, transformOrigin: 'left center' },
});

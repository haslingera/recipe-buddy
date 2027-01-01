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
  /** `trailing` stands at the line's far end instead and stays there (the selection's Select all and Cancel). */
  trailingAtEnd?: boolean;
  /** Shown at the bar's size whatever the scroll (a phone while selecting: the count beside Select all and Cancel). */
  small?: boolean;
};

/**
 * Where the shrinking title is. At rest the large title is where a title under a back-to line is (`titlePlace`; `band` in
 * all). Scrolling moves it in two steps, one after the other: over the first `lift` it goes up with the page at its full
 * size, until the room above it equals the room under it; from there to `fold` it shrinks in the middle of the band,
 * which closes by `close` down to the `bar`.
 */
export function useShrinkingTitleSize() {
  const { top: safe } = useSafeAreaInsets();
  const compact = useCompact();
  const width = useWindowWidth();
  const bar = compact ? shrinkingTitle.bar : shrinkingTitle.wideBar;
  const place = titlePlace(width);
  const band = place.top + textStyles.title.lineHeight + place.under;
  const lift = place.top - place.under;
  return { safe, titleTop: place.top, band, bar, lift, close: band - lift - bar, fold: lift + shrinkingTitle.shrinkOver, top: safe + band };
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

/**
 * A tilt nobody sees (0.06px over a title 170px long) that keeps the title from jittering in a browser while it shrinks.
 * Chrome draws the letters again at every size, and puts level text on whole pixels of the screen each time, so its top
 * and its baseline jump up and down by a pixel. Text that isn't level it draws exactly where it is. `will-change` doesn't
 * help: Chrome draws the letters again all the same.
 * Only between the two sizes: at rest and in the bar the words are level, as on whole pixels their edges are crisper.
 * It has to be on a view inside the one that shrinks, and come from a variable: a view whose transform is animated is a
 * layer of its own, whose letters are drawn without its tilt.
 */
const tilt = '0.02deg';
const tiltKeyframes = `0%, 100% { --title-tilt: 0deg; } 1%, 99% { --title-tilt: ${tilt}; }`;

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
 * The top of a tab's own page: the large title, which goes up with the page until the room above and under it is equal,
 * and then shrinks into the bar with that room staying equal, following the scroll and never snapping. While it shrinks
 * the page goes on under the band, which closes more slowly than the page rises. The band is the frame's color, and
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
  const { safe, titleTop, band, lift, close, fold } = useShrinkingTitleSize();
  // The window's width until the bar's own is measured, so the title is drawn with the page's first frame
  const windowWidth = useWindowWidth();
  const [measured, setOuter] = useState(0);
  const outer = measured || windowWidth;
  const small = shrinkingTitle.smallTitle / textStyles.title.fontSize;
  // The content's edge in the page's scroll view, which may be narrower than the band
  const edge = (outer - (width || outer)) / 2 + contentEdge(width || outer);

  // Up with the page by `lift`, then on by `by` as the title shrinks: all of `close` for the band's edge, half for its middle
  const along = (by: number) => scrollY.interpolate({ inputRange: [0, lift, fold], outputRange: [0, -lift, -lift - by], extrapolate: 'clamp' });
  const rising = (by: number) => `${(100 * lift) / fold}% { transform: translateY(${-lift}px); } to { transform: translateY(${-lift - by}px); }`;
  const fillRef = useRef<ComponentRef<typeof View>>(null);
  const rowRef = useRef<ComponentRef<typeof View>>(null);
  const titleRef = useRef<ComponentRef<typeof View>>(null);
  // What follows the title moves left as the title shrinks towards its start, so it stays right beside it
  const [titleWidth, setTitleWidth] = useState(0);
  const shift = alwaysSmall || trailingAtEnd ? 0 : -Math.round((1 - small) * titleWidth);
  useAlongScroll(fillRef, timeline, `shrink-fill-${lift}-${close}`, rising(close), 0, fold);
  useAlongScroll(rowRef, timeline, `shrink-row-${lift}-${close}`, rising(close / 2), 0, fold);
  const s = Math.round(small * 1000);
  useAlongScroll(titleRef, alwaysSmall ? null : timeline, `shrink-title-${s}`, `to { transform: scale(${small}); }`, lift, fold);
  const wordsRef = useRef<ComponentRef<typeof View>>(null);
  useAlongScroll(wordsRef, alwaysSmall ? null : timeline, 'shrink-tilt', tiltKeyframes, lift, fold);
  const css = timeline !== null;
  const tilted = css
    ? { transform: [{ rotate: 'var(--title-tilt, 0deg)' }] }
    : Platform.OS === 'web' && {
        transform: [
          { rotate: scrollY.interpolate({ inputRange: [lift, lift + 0.1, fold - 0.1, fold], outputRange: ['0deg', tilt, tilt, '0deg'], extrapolate: 'clamp' }) },
        ],
      };

  return (
    <View style={[styles.top, { height: safe + band }]} pointerEvents="box-none" onLayout={(event) => setOuter(event.nativeEvent.layout.width)}>
      {/* The bar's background: it rises with the page, so it ends where the sheet's edge is, its corners under it */}
      <Animated.View ref={fillRef} style={[styles.fill, { height: safe + band }, !css && { transform: [{ translateY: along(close) }] }]}>
        <SheetCorners top={safe + band} />
      </Animated.View>
    <Animated.View
        ref={rowRef}
        style={[
          styles.row,
          { top: safe + titleTop + textStyles.title.lineHeight / 2 - controlHeight / 2, left: edge, right: edge },
          !css && { transform: [{ translateY: along(close / 2) }] },
        ]}
        pointerEvents="box-none"
      >
        <Animated.View
          ref={titleRef}
          onLayout={(event) => setTitleWidth(event.nativeEvent.layout.width)}
          style={[
            styles.title,
            !alwaysSmall &&
              !css && { transform: [{ scale: scrollY.interpolate({ inputRange: [lift, fold], outputRange: [1, small], extrapolate: 'clamp' }) }] },
          ]}
        >
          {alwaysSmall ? (
            <Text variant="barTitle" accessibilityRole="header" numberOfLines={1}>
              {title}
            </Text>
          ) : (
            <Animated.View ref={wordsRef} style={tilted}>
              <LargeTitle title={title} watch={false} menu={menu} oneLine />
            </Animated.View>
          )}
        </Animated.View>
        {trailing ? (
          <Trailing shift={shift} lift={lift} fold={fold} scrollY={scrollY} timeline={alwaysSmall ? null : timeline} css={css} atEnd={trailingAtEnd}>
            {trailing}
          </Trailing>
        ) : null}
      </Animated.View>
    </View>
  );
}

/**
 * What follows the title, moving by `shift` along the scroll while the title shrinks. A component of its own, so it takes up the movement
 * whenever it comes: the grocery list's "⋯" is only there once something is on the list, after the title.
 */
function Trailing({
  shift,
  lift,
  fold,
  scrollY,
  timeline,
  css,
  atEnd,
  children,
}: {
  shift: number;
  lift: number;
  fold: number;
  scrollY: Animated.Value;
  timeline: string | null;
  css: boolean;
  atEnd: boolean;
  children: ReactNode;
}) {
  const ref = useRef<ComponentRef<typeof View>>(null);
  useAlongScroll(ref, timeline, `shrink-trailing-${-shift}`, `to { transform: translateX(${shift}px); }`, lift, fold);
  const moves = !css && shift !== 0;
  return (
    <Animated.View
      ref={ref}
      style={[atEnd && styles.atEnd, moves && { transform: [{ translateX: scrollY.interpolate({ inputRange: [lift, fold], outputRange: [0, shift], extrapolate: 'clamp' }) }] }]}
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

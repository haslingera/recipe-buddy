import { useEffect, useRef, useState, type ComponentRef, type ReactNode, type RefObject } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, controlHeight, pagePadding, pageWidth, shrinkingTitle, spacing, textStyles } from '@/theme';

import { LargeTitle, type TitleMenu } from './CollapsingTitle';
import { SheetCorners } from './SheetCorners';
import { useSheetInset } from './sheetInset';
import { Text } from './Text';
import { Animated } from './animated';
import { useCompact, useWindowWidth } from './useCompact';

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
 * Where the shrinking title is. At rest the large title has `pad` above and below it under the status bar (`band` in
 * all); scrolling by `fold` takes the band down to the bar, the title shrinking into it, centred the whole way.
 */
export function useShrinkingTitleSize() {
  const { top: safe } = useSafeAreaInsets();
  const compact = useCompact();
  const pad = compact ? shrinkingTitle.pad : shrinkingTitle.widePad;
  const bar = compact ? shrinkingTitle.bar : shrinkingTitle.wideBar;
  const band = 2 * pad + textStyles.title.lineHeight;
  return { safe, pad, bar, band, fold: band - bar, top: safe + band };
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

/** Puts `@keyframes` rules in the document once per name. */
function keyframes(name: string, body: string) {
  if (typeof document === 'undefined' || document.getElementById(name)) return;
  const style = document.createElement('style');
  style.id = name;
  style.textContent = `@keyframes ${name} { ${body} }`;
  document.head.appendChild(style);
}

/** Runs the keyframes `name` on the element along the timeline, between two scroll offsets. */
function useAlongScroll(ref: RefObject<unknown>, timeline: string | null, name: string, body: string, from: number, to: number) {
  useEffect(() => {
    const element = ref.current as HTMLElement | null;
    if (!timeline || !element?.style) return;
    keyframes(name, body);
    element.style.setProperty('animation', `${name} linear both`);
    element.style.setProperty('animation-timeline', timeline);
    element.style.setProperty('animation-range', `${from}px ${to}px`);
    return () => {
      element.style.removeProperty('animation');
      element.style.removeProperty('animation-timeline');
      element.style.removeProperty('animation-range');
    };
  }, [ref, timeline, name, body, from, to]);
}

/**
 * The top of a tab's own page: the large title, which shrinks into the bar as the page scrolls, following it and never
 * snapping. The band under the status bar shrinks as fast as the page rises, so the page's first line stays against
 * it, and the title stays centred in it, so the room above and below it stays equal. The band is the frame's color, and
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
  const { safe, pad, band, fold } = useShrinkingTitleSize();
  const inset = useSheetInset();
  // The window's width until the bar's own is measured, so the title is drawn with the page's first frame
  const windowWidth = useWindowWidth();
  const [measured, setOuter] = useState(0);
  const outer = measured || windowWidth;
  const small = shrinkingTitle.smallTitle / textStyles.title.fontSize;
  const edge = (outer - Math.min(width || outer, pageWidth)) / 2 + pagePadding;

  const along = (to: number) => scrollY.interpolate({ inputRange: [0, fold], outputRange: [0, to], extrapolate: 'clamp' });
  const fillRef = useRef<ComponentRef<typeof View>>(null);
  const rowRef = useRef<ComponentRef<typeof View>>(null);
  const titleRef = useRef<ComponentRef<typeof View>>(null);
  const trailingRef = useRef<ComponentRef<typeof View>>(null);
  // What follows the title moves left as the title shrinks towards its start, so it stays right beside it
  const [titleWidth, setTitleWidth] = useState(0);
  const shift = alwaysSmall || trailingAtEnd ? 0 : -Math.round((1 - small) * titleWidth);
  const f = Math.round(fold);
  useAlongScroll(fillRef, timeline, `shrink-fill-${f}`, `to { transform: translateY(${-fold}px); }`, 0, fold);
  useAlongScroll(rowRef, timeline, `shrink-row-${f}`, `to { transform: translateY(${-fold / 2}px); }`, 0, fold);
  const s = Math.round(small * 1000);
  useAlongScroll(titleRef, alwaysSmall ? null : timeline, `shrink-title-${s}`, `to { transform: scale(${small}); }`, 0, fold);
  useAlongScroll(trailingRef, alwaysSmall ? null : timeline, `shrink-trailing-${-shift}`, `to { transform: translateX(${shift}px); }`, 0, fold);
  const css = timeline !== null;

  return (
    <View style={[styles.top, { height: safe + band }]} pointerEvents="box-none" onLayout={(event) => setOuter(event.nativeEvent.layout.width)}>
      {/* The bar's background: it rises with the page, so it ends where the sheet's edge is, its corners under it */}
      <Animated.View ref={fillRef} style={[styles.fill, { height: safe + band }, !css && { transform: [{ translateY: along(-fold) }] }]}>
        <SheetCorners top={safe + band} inset={inset} />
      </Animated.View>
    <Animated.View
        ref={rowRef}
        style={[
          styles.row,
          { top: safe + pad + textStyles.title.lineHeight / 2 - controlHeight / 2, left: edge, right: edge },
          !css && { transform: [{ translateY: along(-fold / 2) }] },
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
          <Animated.View
            ref={trailingRef}
            style={[trailingAtEnd && styles.atEnd, !css && shift !== 0 && { transform: [{ translateX: along(shift) }] }]}
          >
            {trailing}
          </Animated.View>
        ) : null}
      </Animated.View>
    </View>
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

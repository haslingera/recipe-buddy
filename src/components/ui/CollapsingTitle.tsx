import { Stack, useFocusEffect } from 'expo-router';
import {
  createContext,
  type ComponentRef,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from 'react';
import {
  Platform,
  StyleSheet,
  View,
  type GestureResponderEvent,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ScrollView,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { backLine, colors, contentEdge, controlHeight, pagePadding, spacing, textStyles } from '@/theme';

import { setCheckedPage } from '@/lib/atlas/check';

import { StillLayout, useReduceMotionNow } from './Appear';
import { BarTitle } from './BarTitle';
import { IconButton } from './IconButton';
import { CaretDownIcon } from './icons';
import { floatingContentResized, floatingPageGlides, floatingPageTouched, trackFloatingScroll } from './tabsFollow';
import { Tappable } from './Tappable';
import { Text } from './Text';
import { PageScrollContext, type PageScroll } from './scrollContext';
import { useAlongScroll } from './alongScroll';
import { Animated } from './animated';
import { useWindowWidth } from './useCompact';

type ViewHandle = ComponentRef<typeof View>;
type Watched = { title: string; ref: RefObject<ViewHandle | null> };

/** How a large title tells its page about itself. Returns how to take that back. */
const TitleContext = createContext<((watched: Watched) => () => void) | null>(null);

/** Whether the page's large title has scrolled out of view under the navigation bar (so the bar shows it). */
const TitlePassedContext = createContext(false);

/** True once the page's large title has gone under the navigation bar: what sits on the title's line goes there too. */
export function useTitlePassed() {
  return useContext(TitlePassedContext);
}

/**
 * Under a back-to line (`Screen header`): the page's scroll, and where the line's bar ends (`bar`). A `LargeTitle` in it
 * fades out along the scroll, ending where its letters meet the bar, so the bar never cuts it.
 */
type TitleFade = { scrollY: Animated.Value; timeline: string | null; bar: number };
const TitleFadeContext = createContext<TitleFade | null>(null);
export const TitleFadeProvider = TitleFadeContext.Provider;

// Where the web bar starts its title: 4px after the left slot, which holds the back button
const afterBackButton = pagePadding - (IconButton.size - IconButton.iconSize) / 2 + IconButton.size + 4;


/**
 * For a page's scroll view: once its `LargeTitle` has scrolled out of view under the navigation bar, the bar shows
 * the title, small and on one line. Spread `scrollProps` onto the scroll view, pass the page's content through `wrap`
 * and render `bar` beside the scroll view. `Screen` does all of this itself. The tabs also go
 * along with it (`trackFloatingScroll`).
 *
 * `back` says whether the web bar has a back button, which decides where its title starts.
 */
export function useCollapsingTitle({
  back = true,
  glideKey,
  edge = 0,
  meetsBar = false,
  coveredTop = 0,
}: {
  back?: boolean;
  /** How far under the scroll view's top the title goes under what covers it (a page's back-to line, `Screen header`). */
  edge?: number;
  /**
   * Under a back-to line: the title has passed once its letters meet the `edge`, as it has faded out by then
   * (`TitleFadeProvider`), rather than once all of it is under the edge.
   */
  meetsBar?: boolean;
  /** How tall the bar over the page's top is once the page has scrolled (`PageScroll.coveredTop`). */
  coveredTop?: number;
  /** Changes when the page should glide to its top (the grocery list: a line was added there). Not on the first render. */
  glideKey?: unknown;
} = {}) {
  const width = useWindowWidth();
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const viewport = useRef(0);
  const offset = useRef(0);
  const content = useRef(0);
  const listeners = useRef(new Set<() => void>());
  const covered = useRef(0);
  const barOver = useRef(coveredTop);
  useEffect(() => {
    barOver.current = coveredTop;
  }, [coveredTop]);
  const held = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  // The pages behind (other tabs, the stack) stay mounted: only the one in front moves the tabs
  const inFront = useRef(false);
  useFocusEffect(
    useCallback(() => {
      inFront.current = true;
      // The iPhone check scrolls the page in front to photograph all of it (nothing in any other build)
      const unchecked = setCheckedPage({
        measure: () => ({ y: offset.current, height: viewport.current, full: content.current }),
        scrollTo: (y) => scroll.current?.scrollTo({ y, animated: false }),
      });
      return () => {
        inFront.current = false;
        unchecked();
      };
    }, []),
  );
  const pageScroll = useRef<PageScroll>({
    offset: () => offset.current,
    scrollTo: (y, animated = false) => {
      // Known at once, before the scroll event says so, so a page anchored at its end doesn't pull back to its end
      offset.current = y;
      floatingPageGlides(animated);
      scroll.current?.scrollTo({ y, animated });
    },
    frame: () =>
      new Promise((resolve) => {
        const node = scroll.current as unknown as (ViewHandle & { getNativeScrollRef?: () => ViewHandle | null }) | null;
        const frame = node?.getNativeScrollRef?.() ?? node;
        if (!frame) return resolve(null);
        frame.measureInWindow((_x, top, _width, height) => resolve({ top, height }));
      }),
    subscribe: (listener) => {
      listeners.current.add(listener);
      return () => listeners.current.delete(listener);
    },
    coveredBottom: () => covered.current,
    coverBottom: (height) => {
      covered.current = height;
    },
    coveredTop: () => barOver.current,
    holdStill: (ms) => {
      if (Platform.OS !== 'web') return;
      const view = scroll.current as unknown as (HTMLElement & { getNativeScrollRef?: () => HTMLElement | null }) | null;
      const node = view?.getNativeScrollRef?.() ?? view;
      if (!node?.style) return;
      node.style.setProperty('overflow-anchor', 'none');
      clearTimeout(held.current);
      held.current = setTimeout(() => node.style.removeProperty('overflow-anchor'), ms);
    },
  });
  const [watched, setWatched] = useState<Watched | null>(null);
  // Once a title has been watched, the bar's option has to be reset when it goes, not just left out
  const [used, setUsed] = useState(false);
  const [passed, setPassed] = useState(false);

  const register = useCallback((next: Watched) => {
    setWatched(next);
    setUsed(true);
    return () => {
      setWatched((current) => (current === next ? null : current));
      setPassed(false);
    };
  }, []);

  const check = () => {
    const title = watched?.ref.current;
    // The scroll view's own node, whose top is the bar's bottom edge
    const node = scroll.current as unknown as (ViewHandle & { getNativeScrollRef?: () => ViewHandle | null }) | null;
    const frame = node?.getNativeScrollRef?.() ?? node;
    if (!title || !frame) return;
    frame.measureInWindow((_x, frameTop) => {
      title.measureInWindow((_titleX, titleTop, _width, titleHeight) => setPassed(
          meetsBar ? titleTop + backLine.titleInk <= frameTop + edge + 0.5 : titleTop + titleHeight <= frameTop + edge,
        ));
    });
  };

  // On a wide web window the content is a centered column while the bar spans the window; the title follows the content
  const contentStart = contentEdge(width);
  const inset = Platform.OS === 'web' ? Math.max(0, contentStart - (back ? afterBackButton : pagePadding)) : 0;


  // Glides to the top each time `glideKey` changes (jumps there with reduced motion, or on a page without layout motion)
  const still = useContext(StillLayout);
  const reduceNow = useReduceMotionNow();
  const glideSeen = useRef(glideKey);
  useEffect(() => {
    if (glideSeen.current === glideKey) return;
    glideSeen.current = glideKey;
    offset.current = 0;
    const glides = !still && !reduceNow();
    floatingPageGlides(glides);
    scroll.current?.scrollTo({ y: 0, animated: glides });
  }, [glideKey, still, reduceNow]);

  // Whether a finger is on the page: the tabs hold where they are under it, and settle once it lets go. A drag says so
  // itself, as the touch it began with is called back then (before or after it, depending on the platform)
  const finger = useRef({ touches: false, drags: false });
  const fingerProps = useMemo(() => {
    const says = (next: Partial<typeof finger.current>) => {
      const before = finger.current.touches || finger.current.drags;
      Object.assign(finger.current, next);
      const now = finger.current.touches || finger.current.drags;
      if (now !== before && inFront.current) floatingPageTouched(now);
    };
    return {
      onTouchStart: () => says({ touches: true }),
      onTouchEnd: (event: GestureResponderEvent) => says({ touches: event.nativeEvent.touches.length > 0 }),
      onTouchCancel: () => says({ touches: false }),
      onScrollBeginDrag: () => says({ drags: true }),
      onScrollEndDrag: () => says({ drags: false }),
    };
  }, []);

  return {
    /** The page's large title, while one is watched, and whether it has gone under the bar. */
    title: watched?.title ?? null,
    passed: watched !== null && passed,
    scrollProps: {
      ref: scroll,
      onScroll: (event: NativeSyntheticEvent<NativeScrollEvent>) => {
        offset.current = event.nativeEvent.contentOffset.y;
        listeners.current.forEach((listener) => listener());
        check();
        // The tabs go along with the page
        const { contentOffset, contentSize, layoutMeasurement } = event.nativeEvent;
        if (inFront.current) trackFloatingScroll(contentOffset.y, contentSize.height - layoutMeasurement.height);
      },
      scrollEventThrottle: 16,
      ...fingerProps,
      onLayout: (event: LayoutChangeEvent) => {
        viewport.current = event.nativeEvent.layout.height;
      },
      onContentSizeChange: (_width: number, height: number) => {
        if (inFront.current) floatingContentResized(height > viewport.current + 1);
        content.current = height;
      },
    },
    wrap: (children: ReactNode) => (
      <PageScrollContext.Provider value={pageScroll.current}>
        <TitleContext.Provider value={register}>
          <TitlePassedContext.Provider value={watched !== null && passed}>{children}</TitlePassedContext.Provider>
        </TitleContext.Provider>
      </PageScrollContext.Provider>
    ),
    bar: used ? (
      <Stack.Screen
        options={{
          headerTitle: watched ? () => <BarTitle title={watched.title} visible={passed} inset={inset} /> : undefined,
        }}
      />
    ) : null,
  };
}

type Props = {
  title: string;
  /** Off where it isn't the page's title, as in the catalog. */
  watch?: boolean;
  /** Makes the title a button that opens a choice (a caret after it), like the overview's collections. */
  menu?: TitleMenu;
  /** A control right beside the title, like the page's "⋯" menu, so it is easy to find. */
  trailing?: ReactNode;
  /** On one line, ending in "…" (a title that shrinks into a bar). */
  oneLine?: boolean;
  style?: StyleProp<ViewStyle>;
};

/** A title that opens a choice: `label` is its accessible name, e.g. "Choose a collection". */
export type TitleMenu = { label: string; onPress: () => void };

/**
 * Under a back-to line: fades the view out along the scroll, ending where the point `ink` under its top meets the line's
 * bar, over at most `backLine.titleFade` of scroll, so the bar never cuts it. Call `measure` from its `onLayout`.
 */
function useFadeUnderBar(ref: RefObject<ViewHandle | null>, ink: number) {
  const fade = useContext(TitleFadeContext);
  const pageScroll = useContext(PageScrollContext);
  // Where the view starts in the page's content, so its fade can be tied to the scroll
  const [top, setTop] = useState<number | null>(null);
  const measure = () => {
    const node = ref.current;
    if (!fade || !pageScroll || !node) return;
    void pageScroll.frame().then((frame) => {
      if (!frame) return;
      node.measureInWindow((_x, y) => setTop(Math.round(y - frame.top + pageScroll.offset())));
    });
  };
  // At least a pixel of scroll, so the fade has a range
  const fadeTo = top === null || !fade ? null : Math.max(1, top + ink - fade.bar);
  const fadeFrom = fadeTo === null ? null : Math.max(0, fadeTo - backLine.titleFade);
  useAlongScroll(ref, fade && fadeTo !== null ? fade.timeline : null, `title-fade`, 'from { opacity: 1; } to { opacity: 0; }', fadeFrom ?? 0, fadeTo ?? 0);
  const value =
    fade && !fade.timeline && fadeFrom !== null && fadeTo !== null
      ? fade.scrollY.interpolate({ inputRange: [fadeFrom, fadeTo], outputRange: [1, 0], extrapolate: 'clamp' })
      : undefined;
  return { measure, value };
}

/**
 * What sits on the large title's line under a back-to line (the form's Save, a cookbook's Add recipe): it fades out
 * along the scroll together with the title, before the line's bar covers it, so the bar never cuts it. Its small
 * copy joins the line instead (`LineCopy`). Elsewhere it is just its children.
 */
export function FadeUnderLine({ children }: { children: ReactNode }) {
  const ref = useRef<ViewHandle>(null);
  const fade = useContext(TitleFadeContext);
  // Together with the title, whose line it is centred on
  const opacity = useFadeUnderBar(ref, backLine.titleInk + (controlHeight - textStyles.title.lineHeight) / 2);
  return (
    <Animated.View ref={ref} collapsable={false} pointerEvents="box-none" onLayout={fade ? opacity.measure : undefined} style={opacity.value !== undefined && { opacity: opacity.value }}>
      {children}
    </Animated.View>
  );
}

/** The large title of a page, in the content. The navigation bar takes it over once it has scrolled out of view. */
export function LargeTitle({ title, watch = true, menu, trailing, oneLine, style }: Props) {
  const register = useContext(TitleContext);
  const ref = useRef<ViewHandle>(null);
  const fade = useContext(TitleFadeContext);
  // The letters meet the bar `titleInk` under the title's box
  const opacity = useFadeUnderBar(ref, backLine.titleInk);

  useEffect(() => {
    if (!watch || !register) return;
    return register({ title, ref });
  }, [watch, register, title]);

  const text = (
    <>
      {menu ? (
        // The fill's room sits outside the text, so the title stays on the content's left edge
        <Tappable label={`${title}, ${menu.label}`} onPress={menu.onPress} style={[styles.menu, oneLine ? styles.menuOneLine : styles.menuInContent]}>
          <View style={styles.menuRow}>
            <Text variant="title" accessibilityRole="header" style={styles.menuText} numberOfLines={1}>
              {title}
            </Text>
            <View style={styles.caret}>
              <CaretDownIcon size={26} color={colors.muted} />
            </View>
          </View>
        </Tappable>
      ) : (
        <Text variant="title" accessibilityRole="header" style={[trailing ? styles.menuText : undefined, oneLine && styles.oneLine]} numberOfLines={oneLine ? 1 : undefined}>
          {title}
        </Text>
      )}
    </>
  );

  return (
    <Animated.View
      ref={ref}
      collapsable={false}
      onLayout={fade ? opacity.measure : undefined}
      style={[oneLine && menu && !trailing && styles.oneLineRow, style, opacity.value !== undefined && { opacity: opacity.value }]}
    >
      {trailing ? (
        <View style={[styles.withTrailing, !menu && styles.firstLine]}>
          {text}
          {menu ? trailing : <View style={styles.besideFirstLine}>{trailing}</View>}
        </View>
      ) : (
        text
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  // One line clips what reaches below its line box, and the display face's descenders (the "g" of "Settings") do: room
  // for them under it, taken back so the title stays where it was
  oneLine: { paddingBottom: spacing.s, marginBottom: -spacing.s },
  menu: {
    alignSelf: 'flex-start',
    marginHorizontal: -Tappable.inset,
  },
  menuInContent: { maxWidth: '100%' },
  // On one line (a tab page's shrinking title) it gives way in its row instead: a width in percent there was taken from
  // a box sized by its own content, less the fill's room, and cut the title on the web (where a `maxWidth: undefined`
  // doesn't take back an earlier one, so it must not be set at all)
  menuOneLine: { flexShrink: 1, minWidth: 0 },
  oneLineRow: { flexDirection: 'row' },
  menuRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  menuText: { flexShrink: 1 },
  // Only the title gives way, never its caret
  caret: { flexShrink: 0 },
  // The control sits right after the title, not at the far end of the line
  withTrailing: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    maxWidth: '100%',
    gap: spacing.s,
  },
  // A title on several lines keeps what follows it beside its first line
  firstLine: { alignItems: 'flex-start' },
  // Taller than the line, it gives that room back above and below, so the line is as tall with it as without
  besideFirstLine: { marginVertical: (textStyles.title.lineHeight - controlHeight) / 2 },
});

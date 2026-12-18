import { Stack } from 'expo-router';
import {
  createContext,
  type ComponentRef,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from 'react';
import {
  Platform,
  StyleSheet,
  View,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ScrollView,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { colors, contentEdge, controlHeight, pagePadding, spacing, textStyles } from '@/theme';

import { useLayoutReduceMotion } from './Appear';
import { BarTitle } from './BarTitle';
import { IconButton } from './IconButton';
import { CaretDownIcon } from './icons';
import { floatingContentResized, trackFloatingScroll } from './floating';
import { Tappable } from './Tappable';
import { Text } from './Text';
import { PageScrollContext, type PageScroll } from './scrollContext';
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

// Where the web bar starts its title: 4px after the left slot, which holds the back button
const afterBackButton = pagePadding - (IconButton.size - IconButton.iconSize) / 2 + IconButton.size + 4;


/**
 * For a page's scroll view: once its `LargeTitle` has scrolled out of view under the navigation bar, the bar shows
 * the title, small and on one line. Spread `scrollProps` onto the scroll view, pass the page's content through `wrap`
 * and render `bar` beside the scroll view. `Screen` does all of this itself. The scroll also condenses the floating tab
 * bar and add button (`trackFloatingScroll`).
 *
 * `back` says whether the web bar has a back button, which decides where its title starts.
 */
export function useCollapsingTitle({
  back = true,
  glideKey,
  edge = 0,
}: {
  back?: boolean;
  /** How far under the scroll view's top the title goes under what covers it (a page's back-to line, `Screen header`). */
  edge?: number;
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
  const pageScroll = useRef<PageScroll>({
    offset: () => offset.current,
    scrollTo: (y, animated = false) => {
      // Known at once, before the scroll event says so, so a page anchored at its end doesn't pull back to its end
      offset.current = y;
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
      title.measureInWindow((_titleX, titleTop, _width, titleHeight) => setPassed(titleTop + titleHeight <= frameTop + edge));
    });
  };

  // On a wide web window the content is a centered column while the bar spans the window; the title follows the content
  const contentStart = contentEdge(width);
  const inset = Platform.OS === 'web' ? Math.max(0, contentStart - (back ? afterBackButton : pagePadding)) : 0;


  // Glides to the top each time `glideKey` changes (jumps there with reduced motion, or on a page without layout motion)
  const reduce = useLayoutReduceMotion();
  const glideSeen = useRef(glideKey);
  useEffect(() => {
    if (glideSeen.current === glideKey) return;
    glideSeen.current = glideKey;
    offset.current = 0;
    scroll.current?.scrollTo({ y: 0, animated: !reduce });
  }, [glideKey, reduce]);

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
        // The floating tab bar and add button condense while the page scrolls down
        trackFloatingScroll(event.nativeEvent.contentOffset.y);
      },
      scrollEventThrottle: 16,
      onLayout: (event: LayoutChangeEvent) => {
        viewport.current = event.nativeEvent.layout.height;
      },
      onContentSizeChange: (_width: number, height: number) => {
        floatingContentResized(height > viewport.current + 1);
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

/** The large title of a page, in the content. The navigation bar takes it over once it has scrolled out of view. */
export function LargeTitle({ title, watch = true, menu, trailing, oneLine, style }: Props) {
  const register = useContext(TitleContext);
  const ref = useRef<ViewHandle>(null);

  useEffect(() => {
    if (!watch || !register) return;
    return register({ title, ref });
  }, [watch, register, title]);

  const text = (
    <>
      {menu ? (
        // The fill's room sits outside the text, so the title stays on the content's left edge
        <Tappable label={`${title}, ${menu.label}`} onPress={menu.onPress} style={[styles.menu, oneLine && styles.menuOneLine]}>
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
    <View ref={ref} collapsable={false} style={[oneLine && menu && !trailing && styles.oneLineRow, style]}>
      {trailing ? (
        <View style={[styles.withTrailing, !menu && styles.firstLine]}>
          {text}
          {menu ? trailing : <View style={styles.besideFirstLine}>{trailing}</View>}
        </View>
      ) : (
        text
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  // One line clips what reaches below its line box, and the display face's descenders (the "g" of "Settings") do: room
  // for them under it, taken back so the title stays where it was
  oneLine: { paddingBottom: spacing.s, marginBottom: -spacing.s },
  menu: {
    alignSelf: 'flex-start',
    maxWidth: '100%',
    marginHorizontal: -Tappable.inset,
  },
  // On one line (a tab page's shrinking title) it gives way in its row instead: a width in percent there was taken from
  // a box sized by its own content, and cut the title to a few letters on the web
  menuOneLine: { maxWidth: undefined, flexShrink: 1, minWidth: 0 },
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
  besideFirstLine: { marginTop: (textStyles.title.lineHeight - controlHeight) / 2 },
});

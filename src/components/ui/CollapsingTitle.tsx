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

import { colors, pagePadding, pageWidth } from '@/theme';

import { BarTitle } from './BarTitle';
import { IconButton } from './IconButton';
import { CaretDownIcon } from './icons';
import { floatingContentResized, trackFloatingScroll } from './floating';
import { Tappable } from './Tappable';
import { Text } from './Text';
import { PageScrollContext, type PageScroll } from './scrollContext';
import { useWindowWidth } from './useCompact';

type ViewHandle = ComponentRef<typeof View>;
// React Native Web's scroll view: its scrolling element and the element its content is laid out in
type WebScrollHandle = { getScrollableNode?: () => HTMLElement | null; getInnerViewNode?: () => HTMLElement | null };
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

/** How near its end a page still counts as being at its end. */
const endSlack = 4;
/** How long a page follows its end after something was added there: while the new row's room opens. */
const followTime = 600;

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
  anchorEnd = false,
  endKey,
}: {
  back?: boolean;
  anchorEnd?: boolean;
  /** For a page anchored at its end: changes whenever something is added at the end, which the page then follows. */
  endKey?: unknown;
} = {}) {
  const width = useWindowWidth();
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const viewport = useRef(0);
  const offset = useRef(0);
  const content = useRef(0);
  // Until when the page follows its end as it grows (something was just added there, see `endKey`)
  const followUntil = useRef(0);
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
      title.measureInWindow((_titleX, titleTop, _width, titleHeight) => setPassed(titleTop + titleHeight <= frameTop));
    });
  };

  // On a wide web window the content is a centered column while the bar spans the window; the title follows the content
  const contentStart = Math.max(0, (width - pageWidth) / 2) + pagePadding;
  const inset = Platform.OS === 'web' ? Math.max(0, contentStart - (back ? afterBackButton : pagePadding)) : 0;

  // Known at once, before the scroll event says so, so the next change can tell whether the page is still at its end
  const toEnd = () => {
    offset.current = Math.max(0, content.current - viewport.current);
    // A browser's end counts what is moved down for a moment (the content gliding to its place after the window changed
    // height, `Screen`), which would scroll the page by that much at once: its end there is where the content's own
    // layout ends, read from the page as it is now
    const web = Platform.OS === 'web' ? (scroll.current as unknown as WebScrollHandle | null) : null;
    const frame = web?.getScrollableNode?.();
    const inner = web?.getInnerViewNode?.();
    if (frame && inner) {
      offset.current = Math.max(0, inner.offsetHeight - frame.clientHeight);
      frame.scrollTop = offset.current;
      return;
    }
    scroll.current?.scrollToEnd({ animated: false });
  };

  useEffect(() => {
    if (!anchorEnd || !content.current) return;
    followUntil.current = Date.now() + followTime;
    offset.current = Math.max(0, content.current - viewport.current);
    scroll.current?.scrollToEnd({ animated: false });
  }, [anchorEnd, endKey]);

  return {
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
        const atEnd = offset.current + viewport.current >= content.current - endSlack;
        viewport.current = event.nativeEvent.layout.height;
        // A page anchored at its end stays there while it gets shorter (a phone's keyboard in a browser)
        if (anchorEnd && atEnd) toEnd();
      },
      onContentSizeChange: (_width: number, height: number) => {
        floatingContentResized(height > viewport.current + 1);
        // A page anchored at its end (the grocery list on a phone) opens there, and follows what is added there while
        // its room opens, so what was just added is always in view
        const first = !content.current;
        content.current = height;
        if (anchorEnd && (first || Date.now() < followUntil.current)) toEnd();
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
  style?: StyleProp<ViewStyle>;
};

/** A title that opens a choice: `label` is its accessible name, e.g. "Choose a collection". */
export type TitleMenu = { label: string; onPress: () => void };

/** The large title of a page, in the content. The navigation bar takes it over once it has scrolled out of view. */
export function LargeTitle({ title, watch = true, menu, trailing, style }: Props) {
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
        <Tappable label={`${title}, ${menu.label}`} onPress={menu.onPress} style={styles.menu}>
          <View style={styles.menuRow}>
            <Text variant="title" accessibilityRole="header" style={styles.menuText} numberOfLines={1}>
              {title}
            </Text>
            <CaretDownIcon size={26} color={colors.muted} />
          </View>
        </Tappable>
      ) : (
        <Text variant="title" accessibilityRole="header" style={trailing ? styles.menuText : undefined}>
          {title}
        </Text>
      )}
    </>
  );

  return (
    <View ref={ref} collapsable={false} style={style}>
      {trailing ? (
        <View style={styles.withTrailing}>
          {text}
          {trailing}
        </View>
      ) : (
        text
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  menu: {
    alignSelf: 'flex-start',
    maxWidth: '100%',
    marginHorizontal: -Tappable.inset,
  },
  menuRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  menuText: { flexShrink: 1 },
  // The control sits right after the title, not at the far end of the line
  withTrailing: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    maxWidth: '100%',
    gap: 4,
  },
});

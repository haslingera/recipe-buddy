import { useFocusEffect, useNavigation } from 'expo-router';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentRef,
  type ReactNode,
  type RefObject,
} from 'react';
import { Dimensions, Platform, StyleSheet, View, type LayoutChangeEvent, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { colors, controlHeight, pagePadding, pageWidth, radius, roomyTitle, spacing, textStyles } from '@/theme';

import { useLayoutReduceMotion } from './Appear';
import { Button } from './Button';
import { LargeTitle, type TitleMenu } from './CollapsingTitle';
import type { SelectionProps } from './FloatingAction';
import { Animated } from './animated';
import { setFloatingOnSheet, useFloatingDockRoom, useKeyboardShown } from './floating';
import { useCompact, useWindowWidth } from './useCompact';

/** What a tab's own page shows in its title. */
export type RoomyTitleProps = {
  title: string;
  /** Makes the title a button that opens a choice (the overview's sets of recipes). */
  menu?: TitleMenu;
  /** At the right end of the title's line (the grocery list's "⋯", from 640px the add button); it moves with the title. */
  trailing?: ReactNode;
  /** Opens already folded (the screen atlas). */
  startFolded?: boolean;
};

/**
 * Where the parts of the title over the card are, in the page's scroll content (whose top is the screen's top: these
 * pages have no navigation bar). The large title stands on the beige with `roomyTitle.pad` above and below it; the card
 * starts under that. Scrolling by `fold` shrinks the band between the top and the card to the bar, the title centred in
 * it. On a phone the card spans the window; from 640px it is the page's column.
 */
export function useRoomyGeometry() {
  const { top: safe } = useSafeAreaInsets();
  const width = useWindowWidth();
  const compact = useCompact();
  const [window] = useState(() => Dimensions.get('window').height);
  const bar = compact ? roomyTitle.bar : roomyTitle.wideBar;
  const restBand = 2 * roomyTitle.pad + textStyles.title.lineHeight;
  const cardWidth = compact ? width : Math.min(pageWidth, width) - 2 * pagePadding;
  const cardLeft = compact ? 0 : Math.round((width - cardWidth) / 2);
  const inset = compact ? pagePadding : roomyTitle.cardInset;
  return {
    safe,
    window,
    compact,
    /** The sticky bar: from the screen's top, the status bar and the bar's line. */
    barHeight: safe + bar,
    /** Where the card starts at rest. */
    sheetTop: safe + restBand,
    /** The scroll at which the card has reached the bar and the title has shrunk into it. */
    fold: restBand - bar,
    /** The title's line (a control tall, so the "⋯" fits it), centred on the large title at rest. */
    rowTop: safe + roomyTitle.pad + textStyles.title.lineHeight / 2 - controlHeight / 2,
    cardLeft,
    cardWidth,
    /** The title's start and the line's end: the card's content edges. */
    rowLeft: cardLeft + inset,
    rowRight: cardLeft + inset - spacing.s,
  };
}

type Geometry = ReturnType<typeof useRoomyGeometry>;
type ViewHandle = ComponentRef<typeof View>;

/**
 * Whether the browser runs an animation along the page's scroll (`animation-timeline: scroll()`): then the fold is
 * that, moved by the browser in the same frame as the list. Moved from the scroll events instead, it trails the list a
 * frame or more on a phone, whose browser scrolls on its own and tells the page afterwards: the title steps.
 */
const scrollTimeline =
  Platform.OS === 'web' && typeof CSS !== 'undefined' && typeof CSS.supports === 'function' && CSS.supports('animation-timeline', 'scroll()');

/** Puts `@keyframes` rules in the document once per name. */
function keyframes(name: string, body: string) {
  if (typeof document === 'undefined' || document.getElementById(name)) return;
  const style = document.createElement('style');
  style.id = name;
  style.textContent = `@keyframes ${name} { ${body} }`;
  document.head.appendChild(style);
}

/** Runs `name` on the element along the nearest scroll, between two scroll offsets (the web with `scrollTimeline`). */
function useScrollAnimation(ref: RefObject<unknown>, name: string | null, from: number, to: number) {
  useEffect(() => {
    const element = ref.current as HTMLElement | null;
    if (!name || !element?.style) return;
    element.style.setProperty('animation', `${name} linear both`);
    element.style.setProperty('animation-timeline', 'scroll(nearest block)');
    element.style.setProperty('animation-range', `${from}px ${to}px`);
    return () => {
      element.style.removeProperty('animation');
      element.style.removeProperty('animation-timeline');
      element.style.removeProperty('animation-range');
    };
  }, [ref, name, from, to]);
}

/** On a page's card: how tall the part of it is that shows at rest, over what floats at its foot. */
const SheetContext = createContext<{ centre: number } | null>(null);

/** True on a tab page's card: a list there has no rule under its last row, and `PageHeader` stays out (the title is above it). */
export function useOnSheet() {
  return useContext(SheetContext) !== null;
}

/**
 * Centres its content in the part of the card that shows at rest, between its top and what floats at the bottom (an
 * empty state: it isn't a list). It stays there when the keyboard comes up. Elsewhere it is a plain block.
 */
export function SheetCentre({ children }: { children: ReactNode }) {
  const sheet = useContext(SheetContext);
  if (!sheet) return <>{children}</>;
  return <View style={[styles.centre, { minHeight: sheet.centre }]}>{children}</View>;
}

// The page that shows now folds its title when its docked line takes the keyboard
let reveal: (() => void) | null = null;

/** Called by a docked line as it takes the focus: the page scrolls to where its title has folded, as the keyboard rises. */
export function revealRoomyList() {
  reveal?.();
}

/**
 * The title over the card of a tab's own page (`Screen roomy`). Spread `scrollProps` onto the page's scroll view and put
 * `content(bar, children, end)` in it: the title's bar (sticky), the room down to the card, and the card.
 *
 * A page whose content fits the window doesn't scroll, and its title stays large. A longer one can always scroll far
 * enough to fold its title. While the keyboard is up (a phone's docked line) the page can always fold, and once it has,
 * the room above the card is taken out of the scroll range (and given back as the keyboard goes): the list scrolls as
 * usual but can't be pulled back past the fold. Neither change moves anything on the screen.
 */
export function useRoomyTitle({
  enabled,
  scroll,
  bottom,
  barRoom,
  keyboardRoom = 0,
  startFolded = false,
  nativeFold = false,
}: {
  enabled: boolean;
  /** The scroll view sends its scroll to `scrollY` on the native side (`Animated.event`, native driver). */
  nativeFold?: boolean;
  startFolded?: boolean;
  /** The page's scroll view, to glide it to where the title has folded. */
  scroll: RefObject<{ scrollTo: (options: { y: number; animated?: boolean }) => void } | null>;
  /** The room the page keeps at its end for what floats over it (the tab bar, the docked line). */
  bottom: number;
  /** The room for the tab bar alone; the docked line's is added as it is measured. */
  barRoom: number;
  /** More room at the card's end while the keyboard covers the window (iOS and Android), so its last rows can be reached. */
  keyboardRoom?: number;
}) {
  // What floats over the card's foot at rest on a phone: the tab bar, and the docked line with its chips. The same on
  // every page, whatever room each keeps at its end, so an empty state sits at the same height on every tab
  const dockRoom = useFloatingDockRoom();
  const geometry = useRoomyGeometry();
  const reduce = useLayoutReduceMotion();
  const keyboard = useKeyboardShown();
  const { fold, sheetTop, compact } = geometry;
  // The page's scroll as if the room were always there (it is taken out while the keyboard holds the fold)
  const offset = useRef(0);
  const [folded, setFolded] = useState(false);
  // The scroll, which the title follows (`RoomyBar`): on iOS and Android moved there by the scroll itself (`nativeFold`,
  // Animated's native driver), so the title keeps step with the list; where the browser runs it (`scrollTimeline`) it isn't needed
  const [scrollY] = useState(() => new Animated.Value(0));
  // The scroll view's height as it is now: shorter in a browser while the keyboard is up
  const [viewport, setViewport] = useState(geometry.window);
  // How tall the page's own content is, without the room the card is given to fill the window
  const [contentHeight, setContentHeight] = useState(0);

  // Held: the room above the card is out of the scroll range (with the keyboard up, once the title has folded)
  const [held, setHeld] = useState(false);
  const heldNow = useRef(false);
  const hold = (on: boolean) => {
    if (heldNow.current === on || (on && !fold)) return;
    heldNow.current = on;
    setHeld(on);
  };
  // As the room goes or comes back, the scroll moves by as much, before the screen is drawn: nothing moves
  const heldSeen = useRef(false);
  useLayoutEffect(() => {
    if (heldSeen.current === held) return;
    heldSeen.current = held;
    scroll.current?.scrollTo({ y: Math.max(0, held ? offset.current - fold : offset.current), animated: false });
  }, [held, fold, scroll]);
  // The docked line took the focus: the page folds as the keyboard rises, even if it fits (it won't over the keyboard)
  const [reaching, setReaching] = useState(false);
  useEffect(() => {
    if (reaching && !heldNow.current && offset.current < fold) scroll.current?.scrollTo({ y: fold, animated: !reduce });
    // Once the page has the length to fold (this render's), not on every scroll
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reaching]);
  const reachingNow = useRef(false);
  useEffect(() => {
    reachingNow.current = reaching;
  }, [reaching]);
  useEffect(() => {
    if (!enabled) return;
    if (!keyboard) hold(false);
    else if (offset.current >= fold - 1) hold(true);
    // `hold` only reads refs and sets state
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [keyboard, enabled, fold]);

  useEffect(() => {
    if (!enabled || !startFolded) return;
    const timer = setTimeout(() => scroll.current?.scrollTo({ y: fold, animated: false }), 50);
    return () => clearTimeout(timer);
    // Only as the page opens
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled]);
  useFocusEffect(
    useCallback(() => {
      if (!enabled) return;
      // Tapping the docked line: the page scrolls to where its title has folded while the keyboard rises
      const mine = () => {
        if (reachingNow.current && !heldNow.current && offset.current < fold) scroll.current?.scrollTo({ y: fold, animated: !reduce });
        reachingNow.current = true;
        setReaching(true);
      };
      // Only a phone's keyboard covers the page; from 640px the line just takes the focus
      if (compact) reveal = mine;
      // What floats at the window's foot fades into the card's color on a phone
      setFloatingOnSheet(compact);
      return () => {
        if (reveal === mine) reveal = null;
        setFloatingOnSheet(false);
      };
    }, [enabled, fold, reduce, scroll, compact]),
  );
  // A tab is at rest each time one comes back to it: as its tab is left (while its own page is the one on top, so a
  // recipe opened from it and closed again still finds the list where it was), the page goes back to its top unseen
  const navigation = useNavigation();
  useEffect(() => {
    if (!enabled) return;
    const tab = navigation.getParent();
    if (!tab) return;
    return tab.addListener('blur', () => {
      if (navigation.getState()?.index !== 0) return;
      offset.current = 0;
      heldNow.current = false;
      heldSeen.current = false;
      setHeld(false);
      setReaching(false);
      scroll.current?.scrollTo({ y: 0, animated: false });
    });
  }, [enabled, navigation, scroll]);

  const onScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    offset.current = event.nativeEvent.contentOffset.y + (heldNow.current ? fold : 0);
    if (!nativeFold && !scrollTimeline) scrollY.setValue(offset.current);
    // Folded once the title is in the bar (what reads the bar's title, e.g. the selection's count)
    setFolded(offset.current >= fold - 0.5);
    if (keyboard && offset.current >= fold - 1) hold(true);
    // Back at rest with the keyboard gone, a page that fits stops scrolling again (it kept its length until then, so
    // nothing jumped as the keyboard went)
    if (!keyboard && reachingNow.current && offset.current <= 0.5) {
      reachingNow.current = false;
      setReaching(false);
    }
  };

  // While the fold is held, as tall as the window is now (with the keyboard up in a browser, a short list doesn't
  // scroll); otherwise as tall as the whole window, so the scroll can come back to the fold as the keyboard goes
  const view = held ? viewport : Math.max(viewport, geometry.window);
  // From 640px the card closes above what floats at the foot, the docked line included (on a phone the card runs on under it)
  const foot = compact ? bottom : bottom + dockRoom + roomyTitle.cardGap;
  const cardEnd = compact ? 0 : roomyTitle.sheetPad;
  const fits = sheetTop + roomyTitle.sheetPad + contentHeight + cardEnd + foot <= view + 0.5;
  // A page that fits doesn't scroll; a longer one, or any while the keyboard is up, can scroll far enough to fold
  const pageMin = (fits && !keyboard && !reaching ? view : view + fold) - sheetTop - (held ? fold : 0);
  // …filling the window down to there at least
  const cardMin = view - sheetTop - foot;
  const sheetValue = {
    centre: compact
      ? Math.max(0, geometry.window - sheetTop - roomyTitle.sheetPad - barRoom - dockRoom)
      : Math.max(0, cardMin - 2 * roomyTitle.sheetPad),
  };
  return {
    geometry,
    folded,
    held,
    scrollY,
    onScroll,
    /** Where a glide to the page's top goes while the keyboard is up: where the title has folded. */
    foldedOffset: () => (heldNow.current ? 0 : fold),
    onLayout: (event: LayoutChangeEvent) => setViewport(event.nativeEvent.layout.height),
    scrollProps: enabled
      ? {
          // These pages draw their own bar: the content starts at the screen's top
          contentInsetAdjustmentBehavior: 'never' as const,
          // Every scroll position, so the title keeps up with the list on a fast screen (the web drops events under 16ms)
          scrollEventThrottle: 1,
          stickyHeaderIndices: [0],
        }
      : {},
    // The scroll view's own children (not one fragment), so the bar can be its sticky first child
    content: (bar: ReactNode, children: ReactNode, end?: ReactNode) => {
      const own = (
        <View style={styles.sheetContent} onLayout={(event) => setContentHeight(event.nativeEvent.layout.height)}>
          {children}
        </View>
      );
      return [
        <View key="bar">{bar}</View>,
        <View key="under" style={{ height: held ? 0 : fold }} />,
        <SheetContext.Provider key="sheet" value={sheetValue}>
          {compact ? (
            <View style={[styles.sheet, { minHeight: pageMin, paddingBottom: bottom + (keyboard ? keyboardRoom : 0) }]}>
              {own}
              {end}
            </View>
          ) : (
            // What the page keeps after its list on a phone (the add button, the room for the keyboard's panel) is on the
            // title's line or not needed here
            <View style={{ minHeight: pageMin, paddingBottom: foot - roomyTitle.cardGap }}>
              <View style={[styles.card, { width: geometry.cardWidth, minHeight: cardMin }]}>{own}</View>
            </View>
          )}
        </SheetContext.Provider>,
      ];
    },
  };
}

/** The page's beige outside a rounded top corner of the card: the top left one (`flip` for the top right). */
function Corner({ flip }: { flip?: boolean }) {
  const r = radius.large;
  return (
    <Svg width={r} height={r} style={flip ? styles.cornerRight : styles.cornerLeft}>
      <Path d={flip ? `M0 0H${r}V${r}A${r} ${r} 0 0 0 0 0Z` : `M0 0H${r}A${r} ${r} 0 0 0 0 ${r}Z`} fill={colors.background} />
    </Svg>
  );
}

/**
 * The title's bar: sticky at the top of the page's scroll content, reaching down over the room to the card. As the page
 * scrolls by `fold`, the band between the top and the card shrinks to the bar and the title shrinks with it to the
 * bar's size (34 to 20), centred in the band the whole way, so the room above and below it stays equal; it follows the
 * scroll and never snaps. Under the bar the card keeps its round top: once its edge has reached the bar it stays there,
 * and the rows slide away under its corners. No line under the bar: the card under it is separation enough.
 */
export function RoomyBar({
  geometry,
  folded,
  held = false,
  scrollY,
  title,
  menu,
  trailing,
  selection,
}: RoomyTitleProps & {
  geometry: Geometry;
  folded: boolean;
  /** Fully folded whatever the scroll says (the room is out of the scroll range while the keyboard holds the fold). */
  held?: boolean;
  /** The page's scroll (`useRoomyTitle`), which the title follows; without it, `folded` sets it at either end. */
  scrollY?: Animated.Value;
  selection?: { cancelWidth?: number } | null;
}) {
  const [fixed] = useState(() => new Animated.Value(folded || held ? 1 : 0));
  useEffect(() => fixed.setValue(folded || held ? 1 : 0), [folded, held, fixed]);
  const live = scrollY !== undefined && !held;
  const fold = Math.max(1, geometry.fold);
  // How far it has folded (0 to 1): a straight line over the scroll, so the native driver can follow it
  const progress = live
    ? scrollY.interpolate({ inputRange: [0, fold], outputRange: [0, 1], extrapolate: 'clamp' })
    : fixed.interpolate({ inputRange: [0, 1], outputRange: [0, 1] });
  const small = roomyTitle.smallTitle / textStyles.title.fontSize;
  // The band's middle comes up by half the scroll: the title's line with it
  const rise = -geometry.fold / 2;
  // While selecting, Cancel is at the bar's start (`RoomySelection`): the folded count sits after it
  const shift = selection ? (selection.cancelWidth ?? 0) + spacing.xs : 0;
  // Scaled around its centre (a transform origin isn't kept the same on every platform), then moved back by what that
  // took off its left: it shrinks towards the line's start
  const [width, setWidth] = useState(0);
  const left = (width * (1 - small)) / 2;

  // On the web, a live page's title runs along its scroll in the browser (`scrollTimeline`); the same path as below
  const css = scrollTimeline && live;
  const x = Math.round((shift - left) * 100) / 100;
  const rowName = css ? `roomy-rise-${Math.round(rise * 100)}` : null;
  const titleName = css ? `roomy-shrink-${x}-${Math.round(small * 1000)}`.replace(/\./g, '_') : null;
  if (rowName) keyframes(rowName, `from { transform: translateY(0px); } to { transform: translateY(${rise}px); }`);
  if (titleName) keyframes(titleName, `from { transform: translateX(0px) scale(1); } to { transform: translateX(${x}px) scale(${small}); }`);
  const rowRef = useRef<ViewHandle>(null);
  const titleRef = useRef<ViewHandle>(null);
  useScrollAnimation(rowRef, rowName, 0, fold);
  useScrollAnimation(titleRef, titleName, 0, fold);

  // Tall enough for the title at rest and for the card's corners under the bar; it takes no room below the bar itself
  const height = Math.max(geometry.sheetTop, geometry.barHeight + radius.large);
  // From 640px the card is centred in the page's content, which on the web keeps the scrollbar's room at both sides
  // (`pageScroll`): the title's line and the corners are placed on the bar's own width, not the window's
  const [barWidth, setBarWidth] = useState<number | null>(null);
  const cardLeft = !geometry.compact && barWidth !== null ? (barWidth - geometry.cardWidth) / 2 : geometry.cardLeft;
  const edge = cardLeft + (geometry.rowLeft - geometry.cardLeft);
  const edgeEnd = cardLeft + (geometry.rowRight - geometry.cardLeft);
  return (
    <View
      style={[styles.bar, { height, marginBottom: geometry.barHeight - height }]}
      pointerEvents="box-none"
      onLayout={(event) => setBarWidth(event.nativeEvent.layout.width)}
    >
      <View style={[styles.barFill, { height: geometry.barHeight }]} pointerEvents="none" />
      <View
        style={[styles.corners, { top: geometry.barHeight, left: cardLeft, width: geometry.cardWidth }]}
        pointerEvents="none"
      >
        <Corner />
        <Corner flip />
      </View>
      <Animated.View
        ref={rowRef}
        style={[
          styles.row,
          { top: geometry.rowTop, left: edge, right: edgeEnd },
          !css && { transform: [{ translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [0, rise] }) }] },
        ]}
        pointerEvents="box-none"
      >
        <Animated.View
          ref={titleRef}
          onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
          style={[
            styles.title,
            !css && {
              transform: [
                { translateX: progress.interpolate({ inputRange: [0, 1], outputRange: [0, shift - left] }) },
                { scale: progress.interpolate({ inputRange: [0, 1], outputRange: [1, small] }) },
              ],
            },
          ]}
        >
          <LargeTitle title={title} watch={false} menu={menu} oneLine />
        </Animated.View>
        {trailing && !selection ? <View style={styles.trailing}>{trailing}</View> : null}
      </Animated.View>
    </View>
  );
}

/**
 * Cancel and Select all while rows are selected, on the bar's line at the screen's top: over the room at rest, in the
 * bar once the title has folded. Render it over the page's scroll view; `onCancelWidth` tells the bar where the folded
 * count starts.
 */
export function RoomySelection({
  geometry,
  selection,
  onCancelWidth,
}: {
  geometry: Geometry;
  selection: SelectionProps;
  onCancelWidth: (width: number) => void;
}) {
  return (
    <View
      style={[styles.selection, { top: geometry.safe, height: geometry.barHeight - geometry.safe, left: geometry.rowLeft - spacing.s, right: geometry.rowRight }]}
      pointerEvents="box-none"
    >
      <View onLayout={(event) => onCancelWidth(event.nativeEvent.layout.width)}>
        <Button variant="text" size="small" fit label={selection.cancelLabel} onPress={selection.onCancel} />
      </View>
      <View>
        <Button
          variant="text"
          size="small"
          fit
          label={selection.allSelected ? selection.selectNoneLabel : selection.selectAllLabel}
          onPress={selection.onToggleAll}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { zIndex: 1 },
  barFill: { position: 'absolute', left: 0, right: 0, top: 0, backgroundColor: colors.background },
  corners: { position: 'absolute', left: 0, right: 0, height: radius.large },
  cornerLeft: { position: 'absolute', left: 0, top: 0 },
  cornerRight: { position: 'absolute', right: 0, top: 0 },
  row: {
    position: 'absolute',
    height: controlHeight,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s,
  },
  title: { flex: 1 },
  trailing: { marginStart: 'auto' },
  selection: {
    position: 'absolute',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    zIndex: 2,
  },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.large,
    borderTopRightRadius: radius.large,
    // No line round it: the step from the page's beige to the sheet's cream is its edge
    paddingTop: roomyTitle.sheetPad,
    paddingHorizontal: pagePadding,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.large,
    paddingVertical: roomyTitle.sheetPad,
    paddingHorizontal: roomyTitle.cardInset,
    marginBottom: roomyTitle.cardGap,
    alignSelf: 'center',
  },
  sheetContent: { gap: spacing.m },
  centre: { justifyContent: 'center' },
});

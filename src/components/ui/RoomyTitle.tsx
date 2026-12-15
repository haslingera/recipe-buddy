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

import { colors, controlHeight, pagePadding, radius, roomyTitle, spacing, textStyles } from '@/theme';

import { useLayoutReduceMotion } from './Appear';
import { Button } from './Button';
import { LargeTitle, type TitleMenu } from './CollapsingTitle';
import type { SelectionProps } from './FloatingAction';
import { Animated } from './animated';
import { setFloatingOnSheet, useFloatingDockRoom, useKeyboardShown } from './floating';

/** What a tab's own page shows in its roomy title. */
export type RoomyTitleProps = {
  title: string;
  /** Makes the title a button that opens a choice (the overview's sets of recipes). */
  menu?: TitleMenu;
  /** At the right end of the title's line (the grocery list's "⋯"); it folds into the bar with the title. */
  trailing?: ReactNode;
  /** Opens already folded (the screen atlas). */
  startFolded?: boolean;
};

/**
 * Where the parts of a roomy title are, in the page's scroll content (whose top is the screen's top: these pages have
 * no navigation bar). The room is read once as the page opens, so a keyboard coming up doesn't change it. In a window
 * lower than `roomyTitle.minWindow` there is no room: the page starts folded, its title in the bar.
 */
export function useRoomyGeometry() {
  const { top: safe } = useSafeAreaInsets();
  const [window] = useState(() => Dimensions.get('window').height);
  const barHeight = safe + roomyTitle.bar;
  const flat = window < roomyTitle.minWindow;
  const room = flat ? barHeight : Math.min(roomyTitle.max, Math.max(roomyTitle.min, Math.round(window * roomyTitle.share)));
  // The title's line is a control tall (the "⋯" fits it); folded, it is centred on the bar's line
  const stuckTop = safe + (roomyTitle.bar - controlHeight) / 2;
  // At rest its text's foot is `gap` above the sheet
  const restTop = room - roomyTitle.gap - textStyles.title.lineHeight / 2 - controlHeight / 2;
  // The scroll at which the title reaches the bar and stays there, small
  const stick = flat ? 0 : Math.max(0, restTop - stuckTop);
  return {
    safe,
    window,
    room,
    flat,
    stick,
    /** Where the title starts to shrink: it is small by the time it reaches the bar. */
    foldStart: Math.max(0, stick - roomyTitle.fold),
    /** Folded: the sheet's top edge has reached the bar. */
    folded: Math.max(stick, room - barHeight),
    /** The sticky bar: from the screen's top, the status bar and the bar's line. */
    barHeight,
    stuckTop,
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

/** On a roomy page's sheet: how tall the part of the sheet is that shows at rest, over what floats at its foot. */
const SheetContext = createContext<{ centre: number } | null>(null);

/** True on a roomy page's sheet: a list there has no rule under its last row. */
export function useOnSheet() {
  return useContext(SheetContext) !== null;
}

/**
 * Centres its content in the part of a roomy page's sheet that shows at rest, between the sheet's top and what floats
 * at the bottom (an empty state: it isn't a list). It stays there when the keyboard comes up: the page folds first, so
 * it stays clear of the keyboard. Elsewhere it is a plain block.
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
 * The roomy title of a tab's own page on a phone (`Screen roomy`). Spread `scrollProps` onto the page's scroll view and
 * put `content(children)` in it: a room, the title's bar (sticky), and the sheet with the page's content.
 *
 * While the keyboard is up and the title has folded, the room above the title is taken out of the scroll range (and
 * given back as the keyboard goes), so the list scrolls as usual but can't be pulled back past the fold: a list or empty
 * state half under the keyboard never stands still. Neither change moves anything on the screen.
 */
export function useRoomyTitle({
  enabled,
  scroll,
  bottom,
  barRoom,
  keyboardRoom = 0,
  sheetStyle,
  startFolded = false,
  nativeFold = false,
}: {
  enabled: boolean;
  /** The scroll view sends its scroll to `scrollY` on the native side (`Animated.event`, native driver). */
  nativeFold?: boolean;
  startFolded?: boolean;
  /** The page's scroll view, to glide it to where the title has folded. */
  scroll: RefObject<{ scrollTo: (options: { y: number; animated?: boolean }) => void } | null>;
  /** The room the sheet keeps at its end for what floats over the page (the tab bar, the docked line). */
  bottom: number;
  /** The room for the tab bar alone; the docked line's is added as it is measured. */
  barRoom: number;
  /** More room at the sheet's end while the keyboard covers the window (iOS and Android), so its last rows can be reached. */
  keyboardRoom?: number;
  sheetStyle?: object;
}) {
  // What floats over the sheet's foot at rest: the tab bar, and the docked line with its chips. The same on every page,
  // whatever room each keeps at its end, so an empty state sits at the same height on every tab
  const dockRoom = useFloatingDockRoom();
  const geometry = useRoomyGeometry();
  const reduce = useLayoutReduceMotion();
  const keyboard = useKeyboardShown();
  const { folded: foldEnd, room, barHeight } = geometry;
  // The page's scroll as if the room were always there (it is taken out while the keyboard holds the fold)
  const offset = useRef(0);
  const [folded, setFolded] = useState(false);
  // The scroll, which the title's fold follows (`RoomyBar`): on iOS and Android moved there by the scroll itself
  // (`nativeFold`, Animated's native driver), so the title keeps step with the list; where the browser runs the fold
  // (`scrollTimeline`) it isn't needed
  const [scrollY] = useState(() => new Animated.Value(0));
  // The scroll view's height as it is now: shorter in a browser while the keyboard is up
  const [viewport, setViewport] = useState(geometry.window);

  // Held: the room above the title is out of the scroll range (with the keyboard up, once the title has folded)
  const shift = Math.max(0, room - barHeight);
  const [held, setHeld] = useState(false);
  const heldNow = useRef(false);
  const hold = (on: boolean) => {
    if (heldNow.current === on || (on && !shift)) return;
    heldNow.current = on;
    setHeld(on);
  };
  // As the room goes or comes back, the scroll moves by as much, before the screen is drawn: nothing moves
  const heldSeen = useRef(false);
  useLayoutEffect(() => {
    if (heldSeen.current === held) return;
    heldSeen.current = held;
    scroll.current?.scrollTo({ y: Math.max(0, held ? offset.current - shift : offset.current), animated: false });
  }, [held, shift, scroll]);
  useEffect(() => {
    if (!enabled) return;
    if (!keyboard) hold(false);
    else if (offset.current >= foldEnd - 1) hold(true);
    // `hold` only reads refs and sets state
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [keyboard, enabled, foldEnd]);

  useEffect(() => {
    if (!enabled || !startFolded) return;
    const timer = setTimeout(() => scroll.current?.scrollTo({ y: foldEnd, animated: false }), 50);
    return () => clearTimeout(timer);
    // Only as the page opens
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled]);
  useFocusEffect(
    useCallback(() => {
      if (!enabled) return;
      // Tapping the docked line: the page scrolls to where its title has folded while the keyboard rises
      const mine = () => {
        if (!heldNow.current && offset.current < foldEnd) scroll.current?.scrollTo({ y: foldEnd, animated: !reduce });
      };
      reveal = mine;
      // What floats at the window's foot fades into the sheet
      setFloatingOnSheet(true);
      return () => {
        if (reveal === mine) reveal = null;
        setFloatingOnSheet(false);
      };
    }, [enabled, foldEnd, reduce, scroll]),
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
      scroll.current?.scrollTo({ y: 0, animated: false });
    });
  }, [enabled, navigation, scroll]);

  const onScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    offset.current = event.nativeEvent.contentOffset.y + (heldNow.current ? shift : 0);
    if (!nativeFold && !scrollTimeline) scrollY.setValue(offset.current);
    // Folded once the title is in the bar (what reads the bar's title, e.g. the selection's count)
    setFolded(offset.current >= geometry.stick);
    if (keyboard && offset.current >= foldEnd - 1) hold(true);
  };

  const sheetValue = { centre: Math.max(0, geometry.window - room - roomyTitle.sheetPad - barRoom - dockRoom) };
  return {
    geometry,
    folded,
    held,
    scrollY,
    onScroll,
    /** Where a glide to the page's top goes while the keyboard is up: where the title has folded. */
    foldedOffset: () => (heldNow.current ? 0 : foldEnd),
    onLayout: (event: LayoutChangeEvent) => setViewport(event.nativeEvent.layout.height),
    scrollProps: enabled
      ? {
          // These pages draw their own bar: the content starts at the screen's top
          contentInsetAdjustmentBehavior: 'never' as const,
          // Every scroll position, so the fold keeps up with the list on a fast screen (the web drops events under 16ms)
          scrollEventThrottle: 1,
          stickyHeaderIndices: [1],
        }
      : {},
    // The scroll view's own children (not one fragment), so the bar can be its sticky second child
    content: (bar: ReactNode, children: ReactNode, end?: ReactNode) => [
      <View key="room" style={{ height: held ? 0 : geometry.stick }} />,
      <View key="bar">{bar}</View>,
      <View key="under" style={{ height: held ? 0 : Math.max(0, room - geometry.stick - barHeight) }} />,
      <SheetContext.Provider key="sheet" value={sheetValue}>
        <View
          style={[
            styles.sheet,
            // Long enough that every page can fold its title, however short its list. While the fold is held, as tall as
            // the window is now (with the keyboard up in a browser, a short list doesn't scroll); otherwise as tall as the
            // whole window, so the scroll can come back to the fold as the keyboard goes, before the window has grown
            { minHeight: (held ? viewport : Math.max(viewport, geometry.window)) + foldEnd - room, paddingBottom: bottom + (keyboard ? keyboardRoom : 0) },
            sheetStyle,
          ]}
        >
          <View style={styles.sheetContent}>{children}</View>
          {/* What the page keeps after its list (a room for what floats) */}
          {end}
        </View>
      </SheetContext.Provider>,
    ],
  };
}

/** The page's beige outside a rounded corner of the sheet, `size` wide: the top left one (`flip` for the top right). */
function Corner({ flip }: { flip?: boolean }) {
  const r = radius.large;
  return (
    <Svg width={r} height={r} style={flip ? styles.cornerRight : styles.cornerLeft}>
      <Path d={flip ? `M0 0H${r}V${r}A${r} ${r} 0 0 0 0 0Z` : `M0 0H${r}A${r} ${r} 0 0 0 0 ${r}Z`} fill={colors.background} />
    </Svg>
  );
}

/**
 * The title's bar: sticky in the page's scroll content, so the title scrolls with the list until it reaches the top,
 * then stays there. Over the fold's last stretch (`roomyTitle.fold`) it shrinks to the bar's size, at the left, following
 * the scroll. Under the bar the sheet keeps its rounded top: once the sheet's edge has reached the bar it stays there,
 * and the rows slide away under its corners. No line under the bar: the sheet under it is separation enough.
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
  /** The page's scroll (`useRoomyTitle`), which the fold follows; without it, `folded` sets it at either end. */
  scrollY?: Animated.Value;
  selection?: { cancelWidth?: number } | null;
}) {
  const still = held || geometry.flat;
  const [fixed] = useState(() => new Animated.Value(folded || still ? 1 : 0));
  useEffect(() => fixed.setValue(folded || still ? 1 : 0), [folded, still, fixed]);
  const live = scrollY !== undefined && !still;
  const start = geometry.foldStart;
  const end = Math.max(start + 1, geometry.stick);
  // How far it has folded (0 to 1): a straight line over the scroll, so the native driver can follow it
  const fold = live
    ? scrollY.interpolate({ inputRange: [start, end], outputRange: [0, 1], extrapolate: 'clamp' })
    : fixed.interpolate({ inputRange: [0, 1], outputRange: [0, 1] });
  const small = roomyTitle.smallTitle / textStyles.title.fontSize;
  // While selecting, Cancel is at the bar's start (`RoomySelection`): the folded count sits after it
  const shift = selection ? (selection.cancelWidth ?? 0) + spacing.xs : 0;
  // Scaled around its centre (a transform origin isn't kept the same on every platform), then moved back by what that
  // took off its left: it shrinks towards the bar's start, its centre on the bar's line
  const [width, setWidth] = useState(0);
  const left = (width * (1 - small)) / 2;

  // On the web, a live page's fold runs along its scroll in the browser (`scrollTimeline`); the same path as below
  const css = scrollTimeline && live;
  const x = Math.round((shift - left) * 100) / 100;
  const titleName = css ? `roomy-fold-${x}-${Math.round(small * 1000)}`.replace(/\./g, '_') : null;
  if (titleName) keyframes(titleName, `from { transform: translateX(0px) scale(1); } to { transform: translateX(${x}px) scale(${small}); }`);
  const titleRef = useRef<ViewHandle>(null);
  useScrollAnimation(titleRef, titleName, start, end);

  return (
    <View style={[styles.bar, { height: geometry.barHeight + radius.large, marginBottom: -radius.large }]} pointerEvents="box-none">
      <View style={[styles.barFill, { height: geometry.barHeight }]} />
      <View style={[styles.corners, { top: geometry.barHeight }]} pointerEvents="none">
        <Corner />
        <Corner flip />
      </View>
      <View style={[styles.row, { top: geometry.stuckTop }]} pointerEvents="box-none">
        <Animated.View
          ref={titleRef}
          onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
          style={[
            styles.title,
            !css && {
              transform: [
                { translateX: fold.interpolate({ inputRange: [0, 1], outputRange: [0, shift - left] }) },
                { scale: fold.interpolate({ inputRange: [0, 1], outputRange: [1, small] }) },
              ],
            },
          ]}
        >
          <LargeTitle title={title} watch={false} menu={menu} oneLine />
        </Animated.View>
        {trailing && !selection ? <View style={styles.trailing}>{trailing}</View> : null}
      </View>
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
    <View style={[styles.selection, { top: geometry.safe }]} pointerEvents="box-none">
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
    left: pagePadding,
    right: pagePadding - spacing.s,
    height: controlHeight,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s,
  },
  title: { flex: 1 },
  trailing: { marginStart: 'auto' },
  selection: {
    position: 'absolute',
    left: pagePadding - spacing.s,
    right: pagePadding - spacing.s,
    height: roomyTitle.bar,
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
  sheetContent: { gap: spacing.m },
  centre: { justifyContent: 'center' },
});

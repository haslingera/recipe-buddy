import { useFocusEffect, useNavigation } from 'expo-router';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ComponentRef, type ReactNode, type RefObject } from 'react';
import {
  Dimensions,
  Platform,
  StyleSheet,
  View,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, controlHeight, pagePadding, radius, roomyTitle, spacing, textStyles } from '@/theme';

import { useLayoutReduceMotion } from './Appear';
import { Button } from './Button';
import { LargeTitle, type TitleMenu } from './CollapsingTitle';
import type { SelectionProps } from './FloatingAction';
import { Animated } from './animated';
import { setFloatingOnSheet, useFloatingDockRoom, useKeyboardInset, useKeyboardShown } from './floating';
import { roomCurve, roomTime } from './Presence';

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
 * no navigation bar). The room is read once as the page opens, so a keyboard coming up doesn't change it.
 */
export function useRoomyGeometry() {
  const { top: safe } = useSafeAreaInsets();
  const [window] = useState(() => Dimensions.get('window').height);
  const room = Math.min(roomyTitle.max, Math.max(roomyTitle.min, Math.round(window * roomyTitle.share)));
  // The title's line is a control tall (the "⋯" fits it); folded, it is centred on the bar's line
  const stuckTop = safe + (roomyTitle.bar - controlHeight) / 2;
  // At rest its text's foot is `gap` above the sheet
  const restTop = room - roomyTitle.gap - textStyles.title.lineHeight / 2 - controlHeight / 2;
  // The scroll at which the title reaches the bar and stays there
  const stick = Math.max(0, restTop - stuckTop);
  const barHeight = safe + roomyTitle.bar;
  return {
    safe,
    window,
    room,
    stick,
    /** Where the fold starts: the room is gone but for the bar's height and the title, still large. */
    foldStart: Math.max(0, stick - roomyTitle.fold),
    /** Folded: the title in the bar and the sheet's top edge right under it. */
    folded: Math.max(stick, room - barHeight),
    /** The sticky bar: from the screen's top, the status bar and the bar's line. */
    barHeight,
    stuckTop,
  };
}

type Geometry = ReturnType<typeof useRoomyGeometry>;
type ViewHandle = ComponentRef<typeof View>;

/**
 * The fold as a path over the scroll: from `foldStart` until the sheet's edge reaches the bar (`end`) the title shrinks;
 * its line is held by the sticky bar from `stick` on, and moved down (`drop`) so that it stays centred between the
 * screen's top and the sheet's edge as that comes up. The drop is 0 at both ends and `peak` at `stick`, straight between.
 */
function foldPath(geometry: Geometry) {
  const { folded: end, foldStart: start, stick, room, stuckTop, barHeight } = geometry;
  const span = Math.max(1, end - start);
  const half = controlHeight / 2;
  const restTop = stick + stuckTop;
  // From the title's centre down to the sheet's edge: at rest (the gap and half the line) and folded (half the bar)
  const dRest = room - (restTop + half);
  const dFold = barHeight - (stuckTop + half);
  const drop = (y: number) => {
    const p = Math.min(1, Math.max(0, (y - start) / span));
    if (p <= 0 || p >= 1) return 0;
    const held = Math.max(stuckTop, restTop - y) + half;
    return room - y - (dRest + (dFold - dRest) * p) - held;
  };
  return { start, end, span, stick, drop, peak: drop(stick) };
}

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

/** Whether the content is on a roomy page's sheet, and how tall the sheet's part over the line is (to centre in it). */
const SheetContext = createContext<{ centre: Animated.Value; shown: (on: boolean) => void } | null>(null);

/** True on a roomy page's sheet: a list there has no rule under its last row. */
export function useOnSheet() {
  return useContext(SheetContext) !== null;
}

/**
 * Centres its content in the part of a roomy page's sheet that shows at rest, between the sheet's top and what floats
 * at the bottom (an empty state: it isn't a list). Elsewhere it is a plain block.
 */
export function SheetCentre({ children }: { children: ReactNode }) {
  const sheet = useContext(SheetContext);
  // While it shows, the page has nothing to scroll to with the keyboard up
  useEffect(() => {
    if (!sheet) return;
    sheet.shown(true);
    return () => sheet.shown(false);
  }, [sheet]);
  if (!sheet) return <>{children}</>;
  return <Animated.View style={[styles.centre, { minHeight: sheet.centre }]}>{children}</Animated.View>;
}

// The page that shows now lets the docked line reveal its list: with the keyboard up, the room above the title goes
let reveal: (() => void) | null = null;

/** Called by a docked line as it takes the focus: the page's room above its title goes (the title stays large). */
export function revealRoomyList() {
  reveal?.();
}

/**
 * The roomy title of a tab's own page on a phone (`Screen roomy`). Spread `scrollProps` onto the page's scroll view and
 * put `content(children)` in it: a room, the title's bar (sticky), and the sheet with the page's content.
 */
export function useRoomyTitle({
  enabled,
  scroll,
  bottom,
  barRoom,
  sheetStyle,
  startFolded = false,
  nativeFold = false,
}: {
  enabled: boolean;
  /** The scroll view sends its scroll to `scrollY` on the native side (`Animated.event`, native driver). */
  nativeFold?: boolean;
  startFolded?: boolean;
  /** The page's scroll view, to glide it to either end of the fold. */
  scroll: RefObject<{ scrollTo: (options: { y: number; animated?: boolean }) => void } | null>;
  /** The room the sheet keeps at its end for what floats over the page (the tab bar, the docked line). */
  bottom: number;
  /** The room for the tab bar alone; the docked line's is added as it is measured. */
  barRoom: number;
  sheetStyle?: object;
}) {
  // What floats over the sheet's foot at rest, as it is now: the tab bar, and the docked line with its chips. The same
  // on every page, whatever room each keeps at its end, so an empty state sits at the same height on every tab
  const dockRoom = useFloatingDockRoom();
  const geometry = useRoomyGeometry();
  const reduce = useLayoutReduceMotion();
  const keyboard = useKeyboardShown();
  // On iOS and Android the keyboard covers the window; a browser makes the window itself shorter (`viewport`)
  const covered = useKeyboardInset();
  const offset = useRef(0);
  const [folded, setFolded] = useState(false);
  // The scroll, which the title's fold follows (`RoomyBar`): on iOS and Android moved there by the scroll itself
  // (`nativeFold`, Animated's native driver), so the title keeps step with the list; where the browser runs the fold
  // (`scrollTimeline`) it isn't needed
  const [scrollY] = useState(() => new Animated.Value(0));
  const { folded: foldEnd, foldStart, room } = geometry;
  // The scroll view's height as it is now: shorter in a browser while the keyboard is up
  const [viewport, setViewport] = useState(geometry.window);
  // How tall the page's own content on the sheet is, to know whether it fits over the keyboard
  const [listHeight, setListHeight] = useState(0);

  // With the keyboard up the page stands where the fold starts (the room above the title gone): what shows of the sheet
  // reaches from there to the line on the keyboard. At rest, from the room's foot to what floats at the window's foot
  const sheetTopAtFoldStart = room - foldStart;
  const overKeyboard = viewport - covered - dockRoom - sheetTopAtFoldStart - roomyTitle.sheetPad;
  const atRest = viewport - room - roomyTitle.sheetPad - barRoom - dockRoom;
  const centre = Math.max(0, keyboard ? overKeyboard : atRest);
  // An empty state, or a list that fits over the keyboard, doesn't scroll while it is up: there is nothing more to see
  const [empty, setEmpty] = useState(false);
  // Held once the page has glided to where the fold starts (held earlier, it would stop the glide on its way)
  const [arrived, setArrived] = useState(false);
  const still = keyboard && arrived && (empty || listHeight <= overKeyboard + 1);

  // An empty state glides to the middle of what shows, as the page glides to where the fold starts
  const [centreValue] = useState(() => new Animated.Value(centre));
  const keyboardSeen = useRef(keyboard);
  useEffect(() => {
    const moving = keyboardSeen.current !== keyboard;
    keyboardSeen.current = keyboard;
    if (!moving || reduce) {
      centreValue.setValue(centre);
      return;
    }
    const glide = Animated.timing(centreValue, { toValue: centre, duration: roomTime, easing: roomCurve, useNativeDriver: false });
    glide.start();
    return () => glide.stop();
  }, [centre, keyboard, reduce, centreValue]);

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
      const mine = () => {
        if (offset.current < foldStart) scroll.current?.scrollTo({ y: foldStart, animated: !reduce });
      };
      reveal = mine;
      // What floats at the window's foot fades into the sheet
      setFloatingOnSheet(true);
      return () => {
        if (reveal === mine) reveal = null;
        setFloatingOnSheet(false);
      };
    }, [enabled, foldStart, reduce, scroll]),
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
      scroll.current?.scrollTo({ y: 0, animated: false });
    });
  }, [enabled, navigation, scroll]);

  const [sheetValue] = useState(() => ({ centre: centreValue, shown: setEmpty }));
  const onScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    offset.current = event.nativeEvent.contentOffset.y;
    setArrived(Math.abs(offset.current - foldStart) < 2);
    if (!nativeFold && !scrollTimeline) scrollY.setValue(offset.current);
    // Folded once the title is in the bar (what reads the bar's title, e.g. the selection's count)
    setFolded(offset.current >= foldEnd);
  };

  return {
    geometry,
    folded,
    scrollY,
    onScroll,
    onLayout: (event: LayoutChangeEvent) => setViewport(event.nativeEvent.layout.height),
    scrollProps: enabled
      ? {
          // These pages draw their own bar: the content starts at the screen's top
          contentInsetAdjustmentBehavior: 'never' as const,
          // Every scroll position, so the fold keeps up with the list on a fast screen (the web drops events under 16ms)
          scrollEventThrottle: 1,
          stickyHeaderIndices: [1],
          scrollEnabled: !still,
        }
      : {},
    // The scroll view's own children (not one fragment), so the bar can be its sticky second child
    content: (bar: ReactNode, children: ReactNode, end?: ReactNode) => [
      <View key="room" style={{ height: geometry.stick }} />,
      <View key="bar">{bar}</View>,
      <View key="under" style={{ height: Math.max(0, geometry.room - geometry.stick - geometry.barHeight) }} />,
      <SheetContext.Provider key="sheet" value={sheetValue}>
          <View
            style={[
              styles.sheet,
              // Long enough that every page can fold its title, however short its list (as tall as the window is now:
              // with the keyboard up in a browser, no further than that)
              { minHeight: viewport + foldEnd - geometry.room, paddingBottom: bottom },
              sheetStyle,
            ]}
          >
            <View style={styles.sheetContent} onLayout={(event) => setListHeight(event.nativeEvent.layout.height)}>
              {children}
            </View>
            {/* What the page keeps after its list (a room for what floats): not part of what has to fit */}
            {end}
          </View>
        </SheetContext.Provider>,
    ],
  };
}

/**
 * The title's bar: sticky in the page's scroll content, so the title scrolls with the list until it reaches the top,
 * then stays there. Over the fold's last stretch it shrinks to the bar's size, following the scroll. No line under the bar: the sheet under it is
 * separation enough.
 */
export function RoomyBar({
  geometry,
  folded,
  scrollY,
  title,
  menu,
  trailing,
  selection,
}: RoomyTitleProps & {
  geometry: Geometry;
  folded: boolean;
  /** The page's scroll (`useRoomyTitle`), which the fold follows; without it, `folded` sets it at either end. */
  scrollY?: Animated.Value;
  selection?: { cancelWidth?: number } | null;
}) {
  const [fixed] = useState(() => new Animated.Value(folded ? 1 : 0));
  useEffect(() => fixed.setValue(folded ? 1 : 0), [folded, fixed]);
  const path = foldPath(geometry);
  // How far it has folded (0 to 1), and how far its line is moved down to stay centred over the sheet's edge: both
  // straight lines over the scroll, so the native driver can follow them
  const fold = scrollY
    ? scrollY.interpolate({ inputRange: [path.start, path.start + path.span], outputRange: [0, 1], extrapolate: 'clamp' })
    : fixed.interpolate({ inputRange: [0, 1], outputRange: [0, 1] });
  const drop =
    scrollY && path.stick > path.start && path.end > path.stick
      ? scrollY.interpolate({ inputRange: [path.start, path.stick, path.end], outputRange: [0, path.peak, 0], extrapolate: 'clamp' })
      : null;
  const small = roomyTitle.smallTitle / textStyles.title.fontSize;
  // While selecting, Cancel is at the bar's start (`RoomySelection`): the folded count sits after it
  const shift = selection ? (selection.cancelWidth ?? 0) + spacing.xs : 0;
  // Scaled around its centre (a transform origin isn't kept the same on every platform), then moved back by what that
  // took off its left: it shrinks towards the bar's start, its centre on the bar's line
  const [width, setWidth] = useState(0);
  const left = (width * (1 - small)) / 2;

  // On the web, a live page's fold runs along its scroll in the browser (`scrollTimeline`); the same path as below
  const css = scrollTimeline && scrollY !== undefined;
  const x = Math.round((shift - left) * 100) / 100;
  const titleName = css ? `roomy-fold-${x}-${Math.round(small * 1000)}`.replace(/\./g, '_') : null;
  const peak = Math.round(path.peak * 100) / 100;
  const at = Math.round(((path.stick - path.start) / path.span) * 10000) / 100;
  const dropName = css ? `roomy-drop-${peak}-${at}`.replace(/\./g, '_') : null;
  if (titleName) keyframes(titleName, `from { transform: translateX(0px) scale(1); } to { transform: translateX(${x}px) scale(${small}); }`);
  if (dropName)
    keyframes(dropName, `0% { transform: translateY(0px); } ${at}% { transform: translateY(${peak}px); } 100% { transform: translateY(0px); }`);
  const rowRef = useRef<ViewHandle>(null);
  const titleRef = useRef<ViewHandle>(null);
  useScrollAnimation(titleRef, titleName, path.start, path.end);
  useScrollAnimation(rowRef, dropName, path.start, path.end);

  return (
    <View style={[styles.bar, { height: geometry.barHeight }]}>
      <Animated.View
        ref={rowRef}
        style={[styles.row, { top: geometry.stuckTop }, !css && drop && { transform: [{ translateY: drop }] }]}
        pointerEvents="box-none"
      >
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
  bar: { backgroundColor: colors.background, zIndex: 1 },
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

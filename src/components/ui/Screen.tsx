import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import {
  Platform,
  ScrollView,
  StyleSheet,
  View,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ScrollViewProps,
  type ViewStyle,
} from 'react-native';
import { KeyboardChatScrollView, useSharedValue } from './keyboard';

import { backLine, colors, contentWidth, controlHeight, pageSide, pageTopPadding, radius, sheetTopRoom, spacing, textStyles, titlePlace } from '@/theme';

import { useLayoutReduceMotion } from './Appear';
import { TitleFadeProvider, useCollapsingTitle } from './CollapsingTitle';
import type { BackStep } from './BackLine';
import { BackLineBand, useBackLineSize } from './BackLineBand';
import { ActionButton, FloatingAction, LineCopy, PhoneSelection, SelectionControls, type SelectionProps } from './FloatingAction';
import { useFloatingLayout, type FloatingKind } from './floating';
import { setFloatingPageScroll } from './tabsFollow';
import { PageRoom } from './pageRoom';
import { pageScroll } from './pageScroll';
import { useHasTouch } from './interaction';
import { fieldFocused } from './keyboardKind';
import { roomCurve, roomTime } from './Presence';
import { SheetCorners } from './SheetCorners';
import { useReportPageShown } from './TabBackdrop';
import { ShrinkingTitle, useScrollTimeline, useShrinkingTitleSize, type ShrinkingTitleProps } from './ShrinkingTitle';
import { Animated } from './animated';
import { PlusIcon } from './icons';
import { useCompact, useWindowWidth } from './useCompact';

/**
 * Scrollable screen content with the standard padding and spacing between blocks. The page itself does not animate:
 * iOS and Android have the native stack's transition, and the web shows the page at once.
 *
 * The page is drawn on a sheet: a view in `colors.background` with round top corners that holds the content, edge to
 * edge, under what sits on the frame (a shrinking title's band, the navigation bar, a page's `above`, which comes before
 * it in the scroll view) and down to the content's end, at least the window's height. Its corners stay round once its
 * edge has scrolled under the bar (`SheetCorners`).
 */
type Props = ScrollViewProps & {
  /** On a phone the page's own title is large in the content, right under the bar (the recipe page), not in the bar. */
  titleInContent?: boolean;
  /**
   * What introduces the page, on the frame above its sheet (a recipe's photo and facts, a cookbook's title and
   * description). The sheet starts a block's gap under it, its first block two gaps further; without it, or while it
   * shows nothing, right under the bar.
   */
  above?: ReactNode;
  /** The page has the floating tab bar under it (`bar`), or the bar and an add button (`action`): its end leaves room for them. */
  floating?: FloatingKind;
  /** The page's add action, floating above the tab bar (`FloatingAction`). Implies `floating="action"`. */
  action?: { label: string; onPress: () => void };
  /** Changes when the page should glide to its top (see `useCollapsingTitle`). */
  glideKey?: unknown;
  /**
   * The page's end rides up with the on-screen keyboard, frame by frame and without a new layout (iOS and Android; a
   * browser shrinks the page itself): for a page whose `docked` panel sits on the keyboard (the grocery list). In a
   * browser the end keeps the panel's height free instead, and that room opens and closes like a `Presence` room.
   */
  liftWithKeyboard?: boolean;
  /** With `liftWithKeyboard`: the height of what is docked on the keyboard, which the end of the content keeps clear of. */
  docked?: number;
  /** While several rows of the page's list are selected: Select all and Cancel take the add action's place (`SelectionControls`). */
  selection?: SelectionProps | null;
  /**
   * What floats over the page after its scroll view and belongs to it (a form's `PageSubmit`): it shares the page's
   * scroll context (`usePageScroll`), so it can say how much of this page it covers.
   */
  over?: ReactNode;
  /**
   * A tab's own page: its large title is at its top at every width and shrinks into the bar as the page scrolls
   * (`ShrinkingTitle`); the navigation bar is hidden. The add action (from 640px) and the selection's controls sit at
   * the end of its line. A page that fits doesn't scroll.
   */
  shrinkingTitle?: ShrinkingTitleProps & {
    /** Opens with the title already shrunk (the screen atlas). */
    startShrunk?: boolean;
  };
  /**
   * The first block starts as far under the sheet's edge as the page's side room (20 on a phone): for a tab's page that
   * starts with text or a card (Settings). A list's rows bring room of their own, so they start closer (`sheetTopRoom`).
   */
  sideRoomAbove?: boolean;
  /**
   * A page deeper than a tab: the back-to line at its top instead of a navigation bar (`BackLineBand`), the page's
   * large title (`LargeTitle`, in `above`) on the frame under it, and once the title has scrolled under the line, its
   * name in the line. The route hides the navigation bar. `steps` is the way back (`usePageTrail`); `photoFirst` when
   * the page starts with a photo or a card rather than its title (a recipe with a photo, one someone sent).
   */
  header?: {
    steps: BackStep[];
    trailing?: ReactNode;
    joinedTrailing?: ReactNode;
    /** Right after the page's name once it has joined the line (from 640px its ⋯). */
    joinedMenu?: ReactNode;
    photoFirst?: boolean;
    /** Opens scrolled past its title, the name in the line (the screen atlas). */
    startScrolled?: boolean;
  };
};

export function Screen({
  contentContainerStyle,
  titleInContent,
  above,
  floating: under,
  action,
  glideKey,
  liftWithKeyboard = false,
  docked = 0,
  selection,
  over,
  shrinkingTitle,
  sideRoomAbove = false,
  header,
  children,
  ...props
}: Props) {
  const floating: FloatingKind | undefined = action ? 'action' : under;
  const width = useWindowWidth();
  const hasTouch = useHasTouch();
  const layout = useFloatingLayout();
  const line = useBackLineSize();
  const headed = Boolean(header) && !shrinkingTitle;
  // A page that starts with its title has it closer to the back-to line than the line's bar is tall (`titlePlace`), so
  // the bar is clear at rest, and the title fades out over the first of the scroll. A photo starts right under the bar
  const titleFirst = headed && Boolean(above) && !header?.photoFirst;
  const raise = titleFirst ? line.bar - titlePlace(width).top : 0;
  // The page's title has gone under the back-to line once its letters meet the line's bar, less that
  const shrinking = Boolean(shrinkingTitle);
  const size = useShrinkingTitleSize();
  const coveredTop = shrinking ? size.top - size.fold : headed ? line.safe + line.bar : 0;
  const collapsing = useCollapsingTitle({ glideKey, edge: headed ? line.safe + line.bar - raise : 0, meetsBar: headed, coveredTop });
  const compact = useCompact();
  // The page's top follows its scroll (a shrinking title, a large title fading under the back-to line)
  const tracked = shrinking || headed;
  // A tab's stand-in sheet behind it goes once the page is drawn
  useReportPageShown();
  // The room between the sheet's edge and its first block: a little more where the page has more room around it
  const sheetPad = sideRoomAbove ? pageSide(width) : sheetTopRoom(width);
  // Between what introduces a page on the frame (a recipe, a cookbook) and the sheet's edge, and under that edge to the
  // first block: the page's side room, so the content is as far from the sheet's edge above as at its sides (20 on a
  // phone, 32 from 640px), more than a tab's own page has, so the intro stands apart
  const aboveGap = pageSide(width);
  const introPad = pageSide(width);

  // The room the content's end needs above the keyboard, beyond the room it has anyway (for the tab bar and the add
  // button, which step aside for the keyboard): the panel on it, and a little air. Nothing while nothing is docked
  const room = floating ? layout.room(floating) : 0;
  const lift = useSharedValue(docked ? docked + spacing.l - room : -100000);
  useEffect(() => {
    lift.set(docked ? docked + spacing.l - room : -100000);
  }, [docked, room, lift]);
  // Only on iOS: on Android following the keyboard frame by frame made the panel's coming and going heavy, so the page
  // there keeps the panel's room free as in a browser (the panel reaches down behind the keyboard, see `Composer`)
  const lifting = liftWithKeyboard && Platform.OS === 'ios';
  // Lifting moves the scroll position along with the keyboard on the UI thread, so nothing is laid out again per frame.
  // Only at the page's end: a page read from its top (the grocery list, whose newest rows are there) stays where it is
  // On iOS and Android the scroll reaches the shrinking title on the native side, in step with the page
  const nativeShrink = tracked && Platform.OS !== 'web' && !lifting;
  const Scroller = lifting ? KeyboardChatScrollView : nativeShrink ? Animated.ScrollView : ScrollView;
  const liftProps = lifting ? { extraContentPadding: lift, keyboardLiftBehavior: 'whenAtEnd' as const } : {};

  // The shrinking title follows the page's scroll: on the web, where it can, along the scroll in the browser
  const scope = useRef<ComponentRef<typeof View>>(null);
  const timeline = useScrollTimeline(scope, collapsing.scrollProps.ref);
  const [scrollY] = useState(() => new Animated.Value(0));
  // The page's scroll and what it has left, for the tabs, which go along with it (`tabsFollow.ts`)
  const [scrollEnd] = useState(() => new Animated.Value(0));
  const scroller = collapsing.scrollProps.ref;
  const scrolled = useMemo(
    () => ({ offset: scrollY, left: Animated.subtract(scrollEnd, scrollY), scroller }),
    [scrollEnd, scrollY, scroller],
  );
  useFocusEffect(
    useCallback(() => (tracked ? setFloatingPageScroll(scrolled) : undefined), [tracked, scrolled]),
  );
  const heights = useRef({ window: 0, content: 0 });
  const measured = (next: { window?: number; content?: number }) => {
    heights.current = { ...heights.current, ...next };
    scrollEnd.setValue(Math.max(0, heights.current.content - heights.current.window));
  };
  // Under the back-to line the large title fades out as it reaches the line's bar (`LargeTitle`)
  const fade = useMemo(() => ({ scrollY, timeline, bar: line.safe + line.bar - raise }), [scrollY, timeline, line.safe, line.bar, raise]);
  // How tall the page is, and its content without the room it is given: a page that fits doesn't scroll; a longer one
  // can always scroll far enough for its title to shrink all the way
  const [viewport, setViewport] = useState(0);
  // The same without what a phone's keyboard takes in a browser, which makes the page shorter for it: an empty state's
  // place is counted from this, so it is known the moment the keyboard goes
  const [atRest, setAtRest] = useState({ width: 0, height: 0 });
  // Both measured before the page's first frame is painted: `onLayout` comes only after it, and an empty state placed by
  // the room would be seen jumping there. Where the page has no size yet (0), `onLayout` tells it
  useLayoutEffect(() => {
    const page = scope.current;
    if (!shrinking || !page?.offsetHeight) return;
    const { offsetWidth, offsetHeight } = page;
    setViewport((known) => known || offsetHeight);
    setAtRest((known) => (known.height ? known : { width: offsetWidth, height: offsetHeight }));
  }, [shrinking]);
  const [inner, setInner] = useState(0);
  const [column, setColumn] = useState(0);
  const topPadding = shrinking
    ? size.top + sheetPad
    : headed
      ? 0
      : pageTopPadding(width, titleInContent);
  // The content's column on the sheet: the page's blocks, with the room kept at its end
  // The page's column: its side room (more from 640px) and its content at most `contentWidth` wide
  const side = pageSide(width);
  const sides: ViewStyle = { paddingHorizontal: side, maxWidth: contentWidth + 2 * side };
  const columnStyle = [styles.column, sides, floating && { paddingBottom: layout.room(floating) }, contentContainerStyle];
  const endRoom = StyleSheet.flatten(columnStyle)?.paddingBottom;
  // Where the sheet starts: under the title's band; under what introduces the page, `aboveGap` under it; or right under
  // the bar. Its first block is `introPad` under its edge after an introduction, else where the page's first line goes
  const introduced = Boolean(above) && !shrinking;
  const sheetPadTop = shrinking ? sheetPad : introduced ? introPad : headed ? sheetPad : topPadding;
  // The room the blocks have without scrolling, for what fills it (`EmptyState`)
  const blocksHeight = shrinking ? Math.max(0, viewport - topPadding - (typeof endRoom === 'number' ? endRoom : 0)) : null;
  // An empty state's drawing a little above the middle of the room down to the tab bar's (the same on every tab)
  const barRoom = layout.room('docked');
  const blocksRoom = useMemo(
    () => (blocksHeight === null ? null : { height: blocksHeight, drawing: Math.round((atRest.height - topPadding - barRoom) * emptyDrawingAt), known: atRest.height > 0 }),
    [blocksHeight, atRest.height, topPadding, barRoom],
  );
  const overflows = shrinking && viewport > 0 && topPadding + inner + (typeof endRoom === 'number' ? endRoom : 0) > viewport + 0.5;

  const onScrollJs = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    collapsing.scrollProps.onScroll(event);
    if (tracked && !nativeShrink && !lifting && !timeline) scrollY.setValue(event.nativeEvent.contentOffset.y);
  };
  // The page that lifts with the keyboard (iOS) isn't React Native's Animated scroll view: its scroll is tied to the
  // native side here, the way Animated ties its own, so what follows it doesn't trail the page there either
  useEffect(() => {
    const view = scroller.current;
    if (!tracked || !lifting || !view) return;
    const tied = Animated.attachNativeEvent(view.getScrollableNode(), 'onScroll', [{ nativeEvent: { contentOffset: { y: scrollY } } }], undefined);
    return () => tied.detach();
  }, [tracked, lifting, scroller, scrollY]);
  // The newest handler, for the native scroll event made once
  const latest = useRef(onScrollJs);
  useEffect(() => {
    latest.current = onScrollJs;
  });
  const nativeOnScroll = useMemo(
    () =>
      // The listener reads the ref only as a scroll comes, never while rendering
      // eslint-disable-next-line react-hooks/refs
      Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], {
        useNativeDriver: true,
        listener: (event: NativeSyntheticEvent<NativeScrollEvent>) => latest.current(event),
      }),
    [scrollY],
  );
  const onLayout = (event: LayoutChangeEvent) => {
    collapsing.scrollProps.onLayout(event);
    measured({ window: event.nativeEvent.layout.height });
    const { width: pageWide, height: pageTall } = event.nativeEvent.layout;
    setViewport(pageTall);
    // While a field has the focus on a touch screen it is the keyboard that changes the height, or the browser's own bar
    // around it; a turned phone changes the width too
    if (!hasTouch || !fieldFocused() || pageWide !== atRest.width) setAtRest((now) => (now.width === pageWide && now.height === pageTall ? now : { width: pageWide, height: pageTall }));
  };
  const onContentSizeChange = (scrollWidth: number, contentHeight: number) => {
    collapsing.scrollProps.onContentSizeChange(scrollWidth, contentHeight);
    measured({ content: contentHeight });
    setColumn(scrollWidth);
  };

  // How tall what introduces the page is, to open scrolled past it
  const introHeight = useRef(0);
  const startShrunk = shrinkingTitle?.startShrunk;
  const startScrolled = header?.startScrolled;
  useEffect(() => {
    if (!startShrunk && !startScrolled) return;
    // Scrolled past the shrinking title's fold, or past what introduces the page (its title) under the back-to line
    const timer = setTimeout(() => collapsing.scrollProps.ref.current?.scrollTo({ y: startShrunk ? size.fold : introHeight.current, animated: false }), 300);
    // Switched back in the dev panel, it goes back to its top
    return () => {
      clearTimeout(timer);
      collapsing.scrollProps.ref.current?.scrollTo({ y: 0, animated: false });
    };
    // Only as the page opens, or as its knob is switched
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [startShrunk, startScrolled]);

  // On the title's line: the selection's controls or, from 640px, the add action at its far end (primary actions stay
  // on the right), or what the page puts there right beside the title
  const lineEnd = selection ? (
    compact ? (
      // On a phone the small text buttons the bar had, so the count keeps its room
      <View style={styles.phoneSelection}>
        <PhoneSelection {...selection} />
      </View>
    ) : (
      <SelectionControls {...selection} placement="inline" />
    )
  ) : action && !compact ? (
    <ActionButton label={action.label} onPress={action.onPress} />
  ) : (
    (shrinkingTitle?.trailing ?? null)
  );
  const lineEndAtEnd = Boolean(selection) || Boolean(action && !compact);

  const page = (
    <>
      {headed ? null : collapsing.bar}
      {collapsing.wrap(
        <TitleFadeProvider value={headed ? fade : null}>
          <Scroller
            {...liftProps}
            // The page keeps the status bar's room itself (`size.top`, `line.safe`); iOS would add it a second time
            contentInsetAdjustmentBehavior="never"
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={[
              styles.content,
              shrinking && { paddingTop: size.top },
              headed && { paddingTop: line.safe + line.bar },
              shrinking && overflows && { minHeight: viewport + size.fold },
            ]}
            {...pageScroll}
            {...collapsing.scrollProps}
            onScroll={nativeShrink ? nativeOnScroll : onScrollJs}
            onLayout={onLayout}
            onContentSizeChange={onContentSizeChange}
            alwaysBounceVertical={shrinking ? overflows : undefined}
            {...props}
          >
            {introduced ? (
              // On the frame, in the content's column; the sheet's edge `aboveGap` under it
              <View
                style={[styles.columnBox, sides, styles.intro, { paddingTop: topPadding, marginTop: -raise, marginBottom: aboveGap }]}
                onLayout={(event) => {
                  introHeight.current = event.nativeEvent.layout.height;
                }}
              >
                {above}
              </View>
            ) : null}
            {/* Under the back-to line with nothing introducing the page (a page that is gone), a little of the frame before it */}
            <View style={[styles.sheet, { paddingTop: sheetPadTop }, headed && !introduced && { marginTop: line.top }]}>
              {/* On iOS it reaches on past the content's end, so the page bouncing there shows the sheet, not the frame */}
              {Platform.OS === 'ios' ? <View pointerEvents="none" style={styles.sheetBeyond} /> : null}
              <View style={columnStyle}>
                {shrinking ? (
                  // Measured without the room the page is given
                  <View style={styles.blocks} onLayout={(event) => setInner(event.nativeEvent.layout.height)}>
                    <PageRoom.Provider value={blocksRoom}>{children}</PageRoom.Provider>
                  </View>
                ) : (
                  children
                )}
                {liftWithKeyboard && !lifting ? <DockedRoom shift={docked ? docked - spacing.xs - room : 0} /> : null}
              </View>
            </View>
            {/* Part of the page: from 640px on the title's line, scrolling with it (on a phone the tab bar draws it), in
                the content's column at the page's top. A shrinking title has them at the end of its own line; on a phone
                the add action is handed to the tab bar */}
            <View
              pointerEvents="box-none"
              // Under a back-to line the title's line is that much further down than a page's first line, and what is on
              // it is centred on the title's first line rather than starting with it
              style={[
                styles.topLayer,
                headed && { top: line.safe + line.bar - raise + topPadding - pageTopPadding(width) - (controlHeight - textStyles.title.lineHeight) / 2 },
              ]}
            >
              <View pointerEvents="box-none" style={[styles.columnBox, sides]}>
                {shrinking ? (
                  action && compact && !selection ? <FloatingAction label={action.label} onPress={action.onPress} /> : null
                ) : selection ? (
                  <SelectionControls {...selection} />
                ) : action ? (
                  <FloatingAction label={action.label} onPress={action.onPress} />
                ) : null}
              </View>
            </View>
          </Scroller>
          {/* Under the navigation bar the sheet's corners stay round as its edge passes under it (a shrinking title hangs
              them under its own band) */}
          {tracked ? null : <SheetCorners />}
          {shrinkingTitle ? (
            <ShrinkingTitle
              title={shrinkingTitle.title}
              menu={shrinkingTitle.menu}
              trailing={lineEnd}
              trailingAtEnd={lineEndAtEnd}
              // On a phone the count is at the bar's size while selecting, so it has room beside the two buttons
              small={Boolean(selection) && compact}
              scrollY={scrollY}
              timeline={timeline}
              width={column}
            />
          ) : null}
          {headed && header ? (
            <BackLineBand
              steps={header.steps}
              current={collapsing.title ?? ''}
              joined={collapsing.passed}
              trailing={header.trailing}
              joinedTrailing={
                // From 640px the add action on the title's line has a small copy at the line's end once it is gone
                action && !compact && !selection ? <LineCopy label={action.label} onPress={action.onPress} icon={PlusIcon} last /> : header.joinedTrailing
              }
              joinedMenu={header.joinedMenu}
              width={column}
              // With its title first, the bar covers only once that has faded
              clearUntil={titleFirst ? backLine.titleInk : 0}
              scrollY={scrollY}
              timeline={timeline}
            />
          ) : null}
          {over}
        </TitleFadeProvider>,
      )}
    </>
  );
  if (!tracked) return page;
  // The scroll and the title over it: one view, so the browser's scroll timeline reaches the title
  return (
    <View ref={scope} style={styles.scope}>
      {page}
    </View>
  );
}

/**
 * How the content's end changes while a panel is docked at the bottom of a page that isn't lifted (the browser and
 * Android): the panel's room replaces the room kept for the tab bar, which steps aside for the keyboard, so the panel
 * sits just under the content's end rather than a tab bar's height away. `shift` may be negative (the panel needs less
 * than the bar). It changes over the same time and curve as a `Presence` room, so what is above it glides instead of
 * jumping, and it takes back the gap in front of it, so it changes nothing while nothing is docked.
 */
function DockedRoom({ shift }: { shift: number }) {
  const reduce = useLayoutReduceMotion();
  const [moved] = useState(() => new Animated.Value(shift));
  useEffect(() => {
    if (reduce) {
      moved.setValue(shift);
      return;
    }
    const glide = Animated.timing(moved, { toValue: shift, duration: roomTime, easing: roomCurve, useNativeDriver: false });
    glide.start();
    return () => glide.stop();
  }, [shift, reduce, moved]);
  return <Animated.View style={{ marginTop: Animated.add(moved, -spacing.m) }} aria-hidden />;
}

// How far down the room an empty state's drawing has its middle, as a share of the room
const emptyDrawingAt = 0.4;

// Under a shrinking title's band, the room between the sheet's edge and the page's first line

const styles = StyleSheet.create({
  scope: { flex: 1 },
  blocks: { gap: spacing.m },
  phoneSelection: { flexDirection: 'row', alignItems: 'center' },
  // The scroll view's content: the frame, with what introduces the page and then the sheet, at least the window's height
  content: { flexGrow: 1 },
  // The page's column, centred; its side room and widest (`sides`) depend on the window
  columnBox: { width: '100%', alignSelf: 'center' },
  intro: { gap: spacing.m },
  // Edge to edge (a wide browser keeps the scrollbar's room on its sides outside the content), down to the content's end
  sheet: { flexGrow: 1, backgroundColor: colors.background, borderTopLeftRadius: radius.sheet, borderTopRightRadius: radius.sheet },
  sheetBeyond: { position: 'absolute', left: 0, right: 0, bottom: -1000, height: 1000, backgroundColor: colors.background },
  column: { width: '100%', alignSelf: 'center', gap: spacing.m, paddingBottom: 48, flexGrow: 1 },
  // Over the page's top: what sits on the title's line from 640px is placed in the column there
  topLayer: { position: 'absolute', top: 0, left: 0, right: 0 },
});

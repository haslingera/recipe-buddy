import { useEffect, useMemo, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import {
  Platform,
  ScrollView,
  StyleSheet,
  View,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ScrollViewProps,
} from 'react-native';
import { KeyboardChatScrollView } from 'react-native-keyboard-controller';
import { useSharedValue } from 'react-native-reanimated';

import { colors, pagePadding, pageTopPadding, pageWidth, radius, spacing } from '@/theme';

import { useLayoutReduceMotion } from './Appear';
import { useCollapsingTitle } from './CollapsingTitle';
import { Button } from './Button';
import { ActionButton, FloatingAction, SelectionControls, type SelectionProps } from './FloatingAction';
import { useFloatingLayout, type FloatingKind } from './floating';
import { PageRoom } from './pageRoom';
import { pageScroll } from './pageScroll';
import { roomCurve, roomTime } from './Presence';
import { SheetCorners } from './SheetCorners';
import { useSheetInset } from './sheetInset';
import { ShrinkingTitle, useScrollTimeline, useShrinkingTitleSize, type ShrinkingTitleProps } from './ShrinkingTitle';
import { Animated } from './animated';
import { useCompact, useWindowWidth } from './useCompact';

/**
 * Scrollable screen content with the standard padding and spacing between blocks. The page itself does not animate:
 * iOS and Android have the native stack's transition, and the web shows the page at once.
 *
 * The page is drawn on a sheet (only paint): one view in `colors.background` with round top corners behind the content,
 * edge to edge, from under what sits on the frame (a shrinking title's band, the navigation bar, a page's `above`) to
 * the content's end, at least the window's height. Its corners stay round once its edge has scrolled under the bar
 * (`SheetCorners`).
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
  children,
  ...props
}: Props) {
  const floating: FloatingKind | undefined = action ? 'action' : under;
  const width = useWindowWidth();
  const layout = useFloatingLayout();
  const collapsing = useCollapsingTitle({ glideKey });
  const compact = useCompact();
  const shrinking = Boolean(shrinkingTitle);
  const inset = useSheetInset();
  // The room between the sheet's edge and its first block: a little more where the page has more room around it
  const sheetPad = compact ? spacing.m : spacing.xl;
  // Between what introduces a page on the frame and the sheet's edge: room to breathe, more where the page has more
  const aboveGap = compact ? spacing.xl : spacing.xxl;
  const size = useShrinkingTitleSize();

  // The room the content's end needs above the keyboard, beyond the room it has anyway (for the tab bar and the add
  // button, which step aside for the keyboard): the panel on it, and a little air. Nothing while nothing is docked
  const room = floating ? layout.room(floating) : 0;
  const lift = useSharedValue(docked ? docked + spacing.l - room : -100000);
  useEffect(() => {
    lift.value = docked ? docked + spacing.l - room : -100000;
  }, [docked, room, lift]);
  // Only on iOS: on Android following the keyboard frame by frame made the panel's coming and going heavy, so the page
  // there keeps the panel's room free as in a browser (the panel reaches down behind the keyboard, see `Composer`)
  const lifting = liftWithKeyboard && Platform.OS === 'ios';
  // Lifting moves the scroll position along with the keyboard on the UI thread, so nothing is laid out again per frame.
  // Only at the page's end: a page read from its top (the grocery list, whose newest rows are there) stays where it is
  // On iOS and Android the scroll reaches the shrinking title on the native side, in step with the page
  const nativeShrink = shrinking && Platform.OS !== 'web' && !lifting;
  const Scroller = lifting ? KeyboardChatScrollView : nativeShrink ? Animated.ScrollView : ScrollView;
  const liftProps = lifting ? { extraContentPadding: lift, keyboardLiftBehavior: 'whenAtEnd' as const } : {};

  // The shrinking title follows the page's scroll: on the web, where it can, along the scroll in the browser
  const scope = useRef<ComponentRef<typeof View>>(null);
  const timeline = useScrollTimeline(scope, collapsing.scrollProps.ref);
  const [scrollY] = useState(() => new Animated.Value(0));
  // How tall the page is, and its content without the room it is given: a page that fits doesn't scroll; a longer one
  // can always scroll far enough for its title to shrink all the way
  const [viewport, setViewport] = useState(0);
  const [viewportWidth, setViewportWidth] = useState(0);
  const [inner, setInner] = useState(0);
  const [column, setColumn] = useState(0);
  const topPadding = shrinking ? size.top + sheetPad : pageTopPadding(width, titleInContent);
  const containerStyle = [
    styles.content,
    { paddingTop: topPadding },
    floating && { paddingBottom: layout.room(floating) },
    contentContainerStyle,
  ];
  const flat = StyleSheet.flatten(containerStyle);
  const endRoom = flat?.paddingBottom;
  // Where the sheet starts: under the title's band, or right under the bar. What sits on the frame above it draws the
  // frame behind itself down to the sheet's edge, `aboveGap` under it, with the sheet's corners there: laid out with
  // the page, so nothing waits for a measurement and the first frame is whole
  const blockGap = typeof flat?.gap === 'number' ? flat.gap : spacing.m;
  const introduced = Boolean(above) && !shrinking;
  const sheetTop = shrinking ? size.top : 0;
  // Edge to edge: from the content's middle as wide as the page's scroll view, less the scrollbar's room a wide browser
  // keeps on its sides. The window's width until the scroll view is measured, so the first frame has it right
  const sheetWidth = (viewportWidth || width) - 2 * inset;
  // The room the blocks have without scrolling, for what fills it (`EmptyState`)
  const blocksRoom = shrinking && viewport > 0 ? Math.max(0, viewport - topPadding - (typeof endRoom === 'number' ? endRoom : 0)) : null;
  const overflows = shrinking && viewport > 0 && topPadding + inner + (typeof endRoom === 'number' ? endRoom : 0) > viewport + 0.5;

  const onScrollJs = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    collapsing.scrollProps.onScroll(event);
    if (shrinking && !nativeShrink && !timeline) scrollY.setValue(event.nativeEvent.contentOffset.y);
  };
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
    setViewport(event.nativeEvent.layout.height);
    setViewportWidth(event.nativeEvent.layout.width);
  };
  const onContentSizeChange = (contentWidth: number, contentHeight: number) => {
    collapsing.scrollProps.onContentSizeChange(contentWidth, contentHeight);
    setColumn(contentWidth);
  };

  const startShrunk = shrinkingTitle?.startShrunk;
  useEffect(() => {
    if (!startShrunk) return;
    const timer = setTimeout(() => collapsing.scrollProps.ref.current?.scrollTo({ y: size.fold, animated: false }), 50);
    return () => clearTimeout(timer);
    // Only as the page opens
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [startShrunk]);

  // On the title's line: the selection's controls or, from 640px, the add action at its far end (primary actions stay
  // on the right), or what the page puts there right beside the title
  const lineEnd = selection ? (
    compact ? (
      // On a phone the small text buttons the bar had, so the count keeps its room
      <View style={styles.phoneSelection}>
        <Button variant="text" size="small" fit label={selection.allSelected ? selection.selectNoneLabel : selection.selectAllLabel} onPress={selection.onToggleAll} />
        <Button variant="text" size="small" fit label={selection.cancelLabel} onPress={selection.onCancel} />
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
      {collapsing.bar}
      {collapsing.wrap(
        <>
          <Scroller
            {...liftProps}
            contentInsetAdjustmentBehavior="automatic"
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={[containerStyle, shrinking && overflows && { minHeight: viewport + size.fold }]}
            {...pageScroll}
            {...collapsing.scrollProps}
            onScroll={nativeShrink ? nativeOnScroll : onScrollJs}
            onLayout={onLayout}
            onContentSizeChange={onContentSizeChange}
            alwaysBounceVertical={shrinking ? overflows : undefined}
            {...props}
          >
            <View pointerEvents="none" style={[styles.sheet, { top: sheetTop, width: sheetWidth, marginLeft: -sheetWidth / 2 }]} />
            {introduced ? (
              // The sheet's edge `aboveGap` under it, and its first block `sheetPad` under that edge (the content's own gap
              // comes after this margin)
              <View style={{ marginBottom: aboveGap + sheetPad - blockGap }}>
                <View
                  pointerEvents="none"
                  style={[styles.frameBehind, { top: -topPadding, bottom: -aboveGap, width: sheetWidth, marginLeft: -sheetWidth / 2 }]}
                >
                  <View style={styles.cornersUnder}>
                    <SheetCorners />
                  </View>
                </View>
                {above}
              </View>
            ) : null}
            {shrinking ? (
              // Measured without the room the page is given
              <View style={styles.blocks} onLayout={(event) => setInner(event.nativeEvent.layout.height)}>
                <PageRoom.Provider value={blocksRoom}>{children}</PageRoom.Provider>
              </View>
            ) : (
              children
            )}
            {liftWithKeyboard && !lifting ? <DockedRoom shift={docked ? docked - spacing.xs - room : 0} /> : null}
            {/* Part of the page: from 640px on the title's line, scrolling with it (on a phone the tab bar draws it). A
                shrinking title has them at the end of its own line; on a phone the add action is handed to the tab bar */}
            {shrinking ? (
              action && compact && !selection ? <FloatingAction label={action.label} onPress={action.onPress} /> : null
            ) : selection ? (
              <SelectionControls {...selection} />
            ) : action ? (
              <FloatingAction label={action.label} onPress={action.onPress} />
            ) : null}
          </Scroller>
          {/* Under the navigation bar the sheet's corners stay round as its edge passes under it (a shrinking title hangs
              them under its own band) */}
          {shrinking ? null : <SheetCorners inset={inset} />}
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
          {over}
        </>,
      )}
    </>
  );
  if (!shrinking) return page;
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

// Under a shrinking title's band, the room between the sheet's edge and the page's first line

const styles = StyleSheet.create({
  // The frame behind what introduces a page, over the sheet, with the sheet's corners hanging under its edge
  frameBehind: { position: 'absolute', left: '50%', backgroundColor: colors.frame },
  cornersUnder: { position: 'absolute', left: 0, right: 0, bottom: -SheetCorners.size, height: SheetCorners.size },
  scope: { flex: 1 },
  blocks: { gap: spacing.m },
  phoneSelection: { flexDirection: 'row', alignItems: 'center' },
  content: { width: '100%', maxWidth: pageWidth, alignSelf: 'center', padding: pagePadding, gap: spacing.m, paddingBottom: 48, flexGrow: 1 },
  // Behind the content, down to its end (at least the window's height, as the content grows to it)
  // On iOS it reaches on past the content's end, so the page bouncing there shows the sheet, not the frame (on the web
  // it would make the page scroll further)
  sheet: { position: 'absolute', left: '50%', bottom: Platform.OS === 'ios' ? -1000 : 0, backgroundColor: colors.background, borderTopLeftRadius: radius.large, borderTopRightRadius: radius.large },
});

import { Stack } from 'expo-router';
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

import { pagePadding, pageTopPadding, pageWidth, spacing } from '@/theme';

import { useLayoutReduceMotion } from './Appear';
import { useCollapsingTitle } from './CollapsingTitle';
import { Button } from './Button';
import { IconButton } from './IconButton';
import { ActionButton, FloatingAction, SelectionControls, type SelectionProps } from './FloatingAction';
import { useFloatingLayout, type FloatingKind } from './floating';
import { pageScroll } from './pageScroll';
import { roomCurve, roomTime } from './Presence';
import { ShrinkingTitle, useScrollTimeline, useShrinkingTitleSize, type ShrinkingTitleProps } from './ShrinkingTitle';
import { Animated } from './animated';
import { useCompact, useWindowWidth } from './useCompact';

/**
 * Scrollable screen content with the standard padding and spacing between blocks. The page itself does not animate:
 * iOS and Android have the native stack's transition, and the web shows the page at once.
 */
type Props = ScrollViewProps & {
  /** On a phone the page's own title is large in the content, right under the bar (the recipe page), not in the bar. */
  titleInContent?: boolean;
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
  const [inner, setInner] = useState(0);
  const [column, setColumn] = useState(0);
  const containerStyle = [
    styles.content,
    { paddingTop: shrinking ? size.top : pageTopPadding(width, titleInContent) },
    floating && { paddingBottom: layout.room(floating) },
    contentContainerStyle,
  ];
  const endRoom = StyleSheet.flatten(containerStyle)?.paddingBottom;
  const overflows = shrinking && viewport > 0 && size.top + inner + (typeof endRoom === 'number' ? endRoom : 0) > viewport + 0.5;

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

  // At the end of the title's line: the selection's controls, from 640px the add action, or what the page puts there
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
  ) : shrinkingTitle?.trailing ? (
    // An icon button's glyph, not its touch room, ends on the content's edge
    <View style={styles.iconEnd}>{shrinkingTitle.trailing}</View>
  ) : null;

  const page = (
    <>
      {shrinking ? <Stack.Screen options={{ headerShown: false }} /> : null}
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
            {shrinking ? (
              // Measured without the room the page is given
              <View style={styles.blocks} onLayout={(event) => setInner(event.nativeEvent.layout.height)}>
                {children}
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
          {shrinkingTitle ? (
            <ShrinkingTitle
              title={shrinkingTitle.title}
              menu={shrinkingTitle.menu}
              trailing={lineEnd}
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

const styles = StyleSheet.create({
  scope: { flex: 1 },
  blocks: { gap: spacing.m },
  phoneSelection: { flexDirection: 'row', alignItems: 'center' },
  iconEnd: { marginEnd: -(IconButton.size - IconButton.iconSize) / 2 },
  content: { width: '100%', maxWidth: pageWidth, alignSelf: 'center', padding: pagePadding, gap: spacing.m, paddingBottom: 48 },
});

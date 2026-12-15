import { Stack } from 'expo-router';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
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
import { FloatingAction, SelectionControls, type SelectionProps } from './FloatingAction';
import { useFloatingLayout, useKeyboardInset, useKeyboardShown, type FloatingKind } from './floating';
import { pageScroll } from './pageScroll';
import { roomCurve, roomTime } from './Presence';
import { RoomyBar, RoomySelection, useRoomyTitle, type RoomyTitleProps } from './RoomyTitle';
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
   * A tab's own page: on a phone its title stands large on the list's sheet under a tall room and folds into the page's
   * own bar as the list scrolls (`RoomyTitle`); the navigation bar is hidden. From 640px it does nothing (the page's
   * `PageHeader` shows the title).
   */
  roomy?: RoomyTitleProps;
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
  roomy,
  children,
  ...props
}: Props) {
  const floating: FloatingKind | undefined = action ? 'action' : under;
  const width = useWindowWidth();
  const layout = useFloatingLayout();
  const compact = useCompact();
  const roomyOn = Boolean(roomy);
  // From 640px a tab page's add button, or the selection's controls, sit at the end of its title's line
  const wideRoomy = roomyOn && !compact;
  const keyboard = useKeyboardShown();
  // What the page asks to keep free at its end (the docked line's room), or the room for what floats over it
  const pageEnd = StyleSheet.flatten(contentContainerStyle)?.paddingBottom;
  // A roomy page glides to where its title has folded while the docked line has the keyboard, to its very top without
  // it (the roomy title is made after the scroll it glides, so it is read through a ref)
  const foldedOffset = useRef<() => number>(() => 0);
  const collapsing = useCollapsingTitle({ glideKey, glideTo: roomyOn && keyboard ? () => foldedOffset.current() : undefined });
  const keyboardInset = useKeyboardInset();
  // Only on iOS: on Android following the keyboard frame by frame made the panel's coming and going heavy, so the page
  // there keeps the panel's room free as in a browser (the panel reaches down behind the keyboard, see `Composer`)
  const lifting = liftWithKeyboard && Platform.OS === 'ios';
  // On iOS and Android a roomy page's scroll reaches its title's fold on the native side, in step with the list
  const nativeFold = roomyOn && Platform.OS !== 'web' && !lifting;
  const roomyTitle = useRoomyTitle({
    enabled: roomyOn,
    nativeFold,
    startFolded: roomy?.startFolded,
    scroll: collapsing.scrollProps.ref,
    bottom: typeof pageEnd === 'number' ? pageEnd : floating ? layout.room(floating) : 0,
    barRoom: floating ? layout.room(floating) : 0,
    // On iOS and Android the keyboard covers the window's foot: the sheet's end reaches past it (a browser shortens the
    // page instead, and a lifting page keeps its own room)
    keyboardRoom: Platform.OS === 'web' || lifting ? 0 : Math.max(0, keyboardInset - (floating ? layout.room(floating) : 0)),
  });
  useEffect(() => {
    foldedOffset.current = roomyTitle.foldedOffset;
  });
  const [cancelWidth, setCancelWidth] = useState(0);

  // The room the content's end needs above the keyboard, beyond the room it has anyway (for the tab bar and the add
  // button, which step aside for the keyboard): the panel on it, and a little air. Nothing while nothing is docked
  const room = floating ? layout.room(floating) : 0;
  const lift = useSharedValue(docked ? docked + spacing.l - room : -100000);
  useEffect(() => {
    lift.value = docked ? docked + spacing.l - room : -100000;
  }, [docked, room, lift]);
  // Lifting moves the scroll position along with the keyboard on the UI thread, so nothing is laid out again per frame.
  // Only at the page's end: a page read from its top (the grocery list, whose newest rows are there) stays where it is
  const Scroller = lifting ? KeyboardChatScrollView : nativeFold ? Animated.ScrollView : ScrollView;
  const liftProps = lifting ? { extraContentPadding: lift, keyboardLiftBehavior: 'whenAtEnd' as const } : {};

  const end = (
    <>
      {liftWithKeyboard && !lifting ? <DockedRoom shift={docked ? docked - spacing.xs - room : 0} /> : null}
      {/* Part of the page: from 640px on the title's line, scrolling with it (on a phone the tab bar draws it) */}
      {wideRoomy ? null : selection ? <SelectionControls {...selection} /> : action ? <FloatingAction label={action.label} onPress={action.onPress} /> : null}
    </>
  );
  const onScrollJs = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    collapsing.scrollProps.onScroll(event);
    if (roomyOn) roomyTitle.onScroll(event);
  };
  // The newest handler, for the native scroll event made once
  const latest = useRef(onScrollJs);
  useEffect(() => {
    latest.current = onScrollJs;
  });
  const { scrollY } = roomyTitle;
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
  const onScroll = nativeFold ? nativeOnScroll : onScrollJs;
  const onLayout = (event: LayoutChangeEvent) => {
    collapsing.scrollProps.onLayout(event);
    if (roomyOn) roomyTitle.onLayout(event);
  };

  return (
    <>
      {roomy ? <Stack.Screen options={{ headerShown: !roomyOn }} /> : null}
      {collapsing.bar}
      {collapsing.wrap(
        <>
          <Scroller
            {...liftProps}
            contentInsetAdjustmentBehavior="automatic"
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={
              roomyOn
                ? styles.roomy
                : [
                    styles.content,
                    { paddingTop: pageTopPadding(width, titleInContent) },
                    floating && { paddingBottom: layout.room(floating) },
                    contentContainerStyle,
                  ]
            }
            {...pageScroll}
            {...collapsing.scrollProps}
            {...roomyTitle.scrollProps}
            onScroll={onScroll}
            onLayout={onLayout}
            {...props}
          >
            {roomyOn && roomy
              ? roomyTitle.content(
                  <RoomyBar
                    {...roomy}
                    trailing={
                      // The line's end leaves room for an icon button's own padding; a filled button ends on the card's edge
                      wideRoomy && selection ? (
                        <View style={styles.onEdge}>
                          <SelectionControls {...selection} placement="inline" />
                        </View>
                      ) : wideRoomy && action ? (
                        <View style={styles.onEdge}>
                          <FloatingAction label={action.label} onPress={action.onPress} placement="inline" />
                        </View>
                      ) : (
                        roomy.trailing
                      )
                    }
                    geometry={roomyTitle.geometry}
                    folded={roomyTitle.folded}
                    held={roomyTitle.held}
                    scrollY={roomyTitle.scrollY}
                    selection={selection && !wideRoomy ? { cancelWidth } : null}
                  />,
                  children,
                  end,
                )
              : (
                  <>
                    {children}
                    {end}
                  </>
                )}
          </Scroller>
          {roomyOn && compact && selection ? (
            <RoomySelection geometry={roomyTitle.geometry} selection={selection} onCancelWidth={setCancelWidth} />
          ) : null}
          {over}
        </>,
      )}
    </>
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
  roomy: { flexGrow: 1 },
  onEdge: { marginEnd: spacing.s },
  content: { width: '100%', maxWidth: pageWidth, alignSelf: 'center', padding: pagePadding, gap: spacing.m, paddingBottom: 48 },
});

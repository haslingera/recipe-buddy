import { useEffect, useState, type ReactNode } from 'react';
import { Platform, ScrollView, StyleSheet, type ScrollViewProps } from 'react-native';
import { KeyboardChatScrollView } from 'react-native-keyboard-controller';
import { useSharedValue } from 'react-native-reanimated';

import { pagePadding, pageTopPadding, pageWidth, spacing } from '@/theme';

import { useLayoutReduceMotion } from './Appear';
import { useCollapsingTitle } from './CollapsingTitle';
import { FloatingAction, SelectionControls, type SelectionProps } from './FloatingAction';
import { useFloatingLayout, type FloatingKind } from './floating';
import { pageScroll } from './pageScroll';
import { roomCurve, roomTime } from './Presence';
import { Animated } from './animated';
import { useWindowWidth } from './useCompact';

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
  /**
   * The content is at least as tall as the window, so a block of it can sit at its end while there is room to spare
   * (`marginTop: 'auto'` on that block; the grocery list's rows on a touch screen). Longer content scrolls as usual,
   * from its top.
   */
  fillWindow?: boolean;
  /** While several rows of the page's list are selected: Select all and Cancel take the add action's place (`SelectionControls`). */
  selection?: SelectionProps | null;
  /**
   * What floats over the page after its scroll view and belongs to it (a form's `PageSubmit`): it shares the page's
   * scroll context (`usePageScroll`), so it can say how much of this page it covers.
   */
  over?: ReactNode;
};

export function Screen({
  contentContainerStyle,
  titleInContent,
  floating: under,
  action,
  glideKey,
  liftWithKeyboard = false,
  docked = 0,
  fillWindow = false,
  selection,
  over,
  children,
  ...props
}: Props) {
  const floating: FloatingKind | undefined = action ? 'action' : under;
  const width = useWindowWidth();
  const layout = useFloatingLayout();
  const collapsing = useCollapsingTitle({ glideKey });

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
  const Scroller = lifting ? KeyboardChatScrollView : ScrollView;
  const liftProps = lifting ? { extraContentPadding: lift, keyboardLiftBehavior: 'whenAtEnd' as const } : {};

  return (
    <>
      {collapsing.bar}
      {collapsing.wrap(
        <>
          <Scroller
            {...liftProps}
            contentInsetAdjustmentBehavior="automatic"
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={[
              styles.content,
              { paddingTop: pageTopPadding(width, titleInContent) },
              floating && { paddingBottom: layout.room(floating) },
              fillWindow && styles.fill,
              contentContainerStyle,
            ]}
            {...pageScroll}
            {...collapsing.scrollProps}
            {...props}
          >
            {children}
            {liftWithKeyboard && !lifting ? <DockedRoom shift={docked ? docked - spacing.xs - room : 0} /> : null}
            {/* Part of the page: from 640px on the title's line, scrolling with it (on a phone the tab bar draws it) */}
            {selection ? <SelectionControls {...selection} /> : action ? <FloatingAction label={action.label} onPress={action.onPress} /> : null}
          </Scroller>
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
  fill: { flexGrow: 1 },
  content: { width: '100%', maxWidth: pageWidth, alignSelf: 'center', padding: pagePadding, gap: spacing.m, paddingBottom: 48 },
});

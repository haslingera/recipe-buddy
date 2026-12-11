import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { Platform, ScrollView, StyleSheet, View, type ScrollViewProps } from 'react-native';
import { KeyboardChatScrollView } from 'react-native-keyboard-controller';
import { useSharedValue } from 'react-native-reanimated';

import { pagePadding, pageTopPadding, pageWidth, spacing } from '@/theme';

import { useReduceMotion } from './Appear';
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
  /**
   * `end`: the content sits at the end of the page while it is short and the page opens scrolled to its end, following
   * what is added there (the grocery list on a phone, where the thumb is).
   */
  anchor?: 'end';
  /** With `anchor="end"`: changes whenever something is added at the end (or the room under it changes), which the page then follows. */
  endKey?: unknown;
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
};

export function Screen({
  contentContainerStyle,
  titleInContent,
  floating: under,
  action,
  anchor,
  endKey,
  liftWithKeyboard = false,
  docked = 0,
  selection,
  over,
  children,
  ...props
}: Props) {
  const floating: FloatingKind | undefined = action ? 'action' : under;
  const width = useWindowWidth();
  const layout = useFloatingLayout();
  const collapsing = useCollapsingTitle({ anchorEnd: anchor === 'end', endKey });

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
  // Lifting moves the scroll position along with the keyboard on the UI thread, so nothing is laid out again per frame
  const Scroller = lifting ? KeyboardChatScrollView : ScrollView;
  const liftProps = lifting ? { extraContentPadding: lift, keyboardLiftBehavior: 'always' as const } : {};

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
              anchor === 'end' && styles.atEnd,
              contentContainerStyle,
            ]}
            {...pageScroll}
            {...collapsing.scrollProps}
            {...props}
          >
            <WindowGlide on={anchor === 'end'}>
              {children}
            </WindowGlide>
            {liftWithKeyboard && !lifting ? <DockedRoom shift={docked ? docked - spacing.xs - room : 0} /> : null}
          </Scroller>
          {over}
        </>,
      )}
      {selection ? <SelectionControls {...selection} /> : action ? <FloatingAction label={action.label} onPress={action.onPress} /> : null}
    </>
  );
}

/**
 * Web, for a page anchored at its end: when the window changes height (a phone's keyboard comes or goes, and the browser
 * shrinks the page for it), the content would jump by the difference in one frame. It is moved back to where it was and
 * glides to its new place over a room's time and curve instead. Elsewhere it is only the content.
 */
function WindowGlide({ on, children }: { on: boolean; children: ReactNode }) {
  const reduce = useReduceMotion();
  const node = useRef<ComponentRef<typeof View>>(null);
  useEffect(() => {
    if (Platform.OS !== 'web' || !on || reduce) return;
    const element = node.current as unknown as HTMLElement | null;
    if (!element) return;
    // How far it is still moved from its place, in the middle of a glide (the transition's value now)
    const gliding = () => {
      const current = getComputedStyle(element).transform;
      return current && current !== 'none' ? new DOMMatrixReadOnly(current).m42 : 0;
    };
    // Where its end's own place was last seen, without a glide's move: scrolling, the window's size and the content's
    // own size move it
    let seen = element.getBoundingClientRect().bottom;
    // Measured once a frame at most, when the browser lays the page out anyway: measuring on every scroll event and every
    // change of size (a list being built as its page opens) made the browser lay the page out again each time
    // (A ResizeObserver reports after the page was laid out and after that frame's callbacks, so it measures at once:
    // waiting a frame there could miss the content's own change of size before the next resize)
    let pending = 0;
    const measure = () => {
      cancelAnimationFrame(pending);
      pending = 0;
      seen = element.getBoundingClientRect().bottom - gliding();
    };
    const look = () => {
      if (pending) return;
      pending = requestAnimationFrame(measure);
    };
    const resized = () => {
      // Still on its way from an earlier change (Brave: the keyboard goes, then the toolbar at the bottom comes back,
      // each a resize of its own): it goes on from where it is now, not from where that glide was taking it
      const was = seen + gliding();
      element.style.transition = 'none';
      element.style.transform = '';
      const now = element.getBoundingClientRect().bottom;
      const moved = now - was;
      seen = now;
      if (Math.abs(moved) < 2) return;
      element.style.transform = `translateY(${-moved}px)`;
      void element.offsetHeight;
      element.style.transition = `transform ${roomTime}ms cubic-bezier(0.4, 0, 0.2, 1)`;
      element.style.transform = '';
    };
    const settled = () => {
      element.style.transition = '';
      measure();
    };
    const sized = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(measure);
    sized?.observe(element);
    window.addEventListener('resize', resized);
    window.addEventListener('scroll', look, true);
    element.addEventListener('transitionend', settled);
    return () => {
      cancelAnimationFrame(pending);
      sized?.disconnect();
      window.removeEventListener('resize', resized);
      window.removeEventListener('scroll', look, true);
      element.removeEventListener('transitionend', settled);
    };
  }, [on, reduce]);
  if (Platform.OS !== 'web' || !on) return <>{children}</>;
  return <View ref={node}>{children}</View>;
}

/**
 * How the content's end changes while a panel is docked at the bottom of a page that isn't lifted (the browser and
 * Android): the panel's room replaces the room kept for the tab bar, which steps aside for the keyboard, so the panel
 * sits just under the content's end rather than a tab bar's height away. `shift` may be negative (the panel needs less
 * than the bar). It changes over the same time and curve as a `Presence` room, so what is above it glides instead of
 * jumping, and it takes back the gap in front of it, so it changes nothing while nothing is docked.
 */
function DockedRoom({ shift }: { shift: number }) {
  const reduce = useReduceMotion();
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
  atEnd: { flexGrow: 1, justifyContent: 'flex-end' },
  content: { width: '100%', maxWidth: pageWidth, alignSelf: 'center', padding: pagePadding, gap: spacing.m, paddingBottom: 48 },
});

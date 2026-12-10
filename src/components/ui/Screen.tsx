import { useEffect, useState, type ReactNode } from 'react';
import { Animated, Platform, ScrollView, StyleSheet, View, useWindowDimensions, type ScrollViewProps } from 'react-native';
import { KeyboardChatScrollView } from 'react-native-keyboard-controller';
import { useSharedValue } from 'react-native-reanimated';

import { pagePadding, pageTopPadding, pageWidth, spacing } from '@/theme';

import { useReduceMotion } from './Appear';
import { useCollapsingTitle } from './CollapsingTitle';
import { FloatingAction, SelectionControls, type SelectionProps } from './FloatingAction';
import { useFloatingLayout, type FloatingKind } from './floating';
import { pageScroll } from './pageScroll';
import { roomCurve, roomTime } from './Presence';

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
  const { width } = useWindowDimensions();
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
            {children}
            {liftWithKeyboard && !lifting ? <DockedRoom height={Math.max(0, docked ? docked + spacing.l - room : 0)} /> : null}
          </Scroller>
          {over}
        </>,
      )}
      {selection ? <SelectionControls {...selection} /> : action ? <FloatingAction label={action.label} onPress={action.onPress} /> : null}
    </>
  );
}

/**
 * The room a panel docked at the bottom of a browser page takes from the content's end. It opens and closes over the
 * same time and curve as a `Presence` room, so what is above it glides up and back instead of jumping. It takes back
 * the gap in front of it, so it adds nothing while it is closed.
 */
function DockedRoom({ height }: { height: number }) {
  const reduce = useReduceMotion();
  const [open] = useState(() => new Animated.Value(height));
  useEffect(() => {
    if (reduce) {
      open.setValue(height);
      return;
    }
    const glide = Animated.timing(open, { toValue: height, duration: roomTime, easing: roomCurve, useNativeDriver: false });
    glide.start();
    return () => glide.stop();
  }, [height, reduce, open]);
  return (
    <View style={styles.dockedRoom} aria-hidden>
      <Animated.View style={{ height: open }} />
    </View>
  );
}

const styles = StyleSheet.create({
  dockedRoom: { marginTop: -spacing.m },
  atEnd: { flexGrow: 1, justifyContent: 'flex-end' },
  content: { width: '100%', maxWidth: pageWidth, alignSelf: 'center', padding: pagePadding, gap: spacing.m, paddingBottom: 48 },
});

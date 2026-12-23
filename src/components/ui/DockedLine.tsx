import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { KeyboardEvents, KeyboardStickyView } from './keyboard';

import { colors, controlHeight, floating, motion, pagePadding, radius, shadow, spacing } from '@/theme';

import { Appear, useLayoutReduceMotion } from './Appear';
import { Button } from './Button';
import { ChoiceChips, type ChoiceOption } from './ChoiceChips';
import { setFloatingDockRoom, thinKeyboard, useFloatingChipsShown, useFloatingLayout } from './floating';
import { Presence, roomCurve } from './Presence';
import { TabsAwayView } from './TabsAwayView';
import { DockBand } from './DockBand';
import { DockFade } from './DockFade';
import { IconButton } from './IconButton';
import { PlusIcon } from './icons';
import { controlMetrics } from './size';
import { useToggleValue } from './useToggleValue';
import { Animated } from './animated';
import { useWindowWidth } from './useCompact';

type Props = {
  /** The line itself: a `ListLine` (mark `add`). It stays mounted wherever the dock is, so it keeps the focus. */
  children: ReactNode;
  /**
   * An on-screen keyboard is up while a line of the page is written: the dock rides on it, with the chips above the line,
   * and the tab bar steps aside. Off, it floats just above the tab bar.
   */
  onKeyboard: boolean;
  /**
   * The chips above the line while one writes (suggestions; the grocery list gives them only on an on-screen keyboard): their room opens when they are given and
   * closes when they go. A press on one leaves the focus (and the keyboard) where it is.
   */
  chips?: { options: ChoiceOption[]; selectedKeys?: string[]; onSelect: (key: string) => void };
  /**
   * A row that stays above the line while the page is read, e.g. the grocery list's switch for what was ticked off: on
   * the line's band, so the page scrolls on behind it, `floating.lineGap` over the line. It steps aside while an
   * on-screen keyboard is up (the chips take its place) and comes back as it goes.
   */
  bar?: ReactNode;
  /**
   * Something that rises above the dock, e.g. an Undo toast (`Toast inBar="row"`), `floating.lineGap` over the chips or
   * the line. It floats over the `bar` while it shows: nothing moves for it.
   */
  above?: ReactNode;
  /** Whether `above` shows now: the gap between it and the line is then filled, so no sliver of a row shows in it. */
  aboveShown?: boolean;
  /**
   * The page's add action beside the line, outside its paper: a round accent plus of the line's height, raised like
   * the line (`IconButton filled`, the default size, a darker hairline edge and `shadow.chip`, the stronger shadow a
   * dark fill needs to show it floats), its label the accessible name ("Add recipe", "Add cookbook").
   * `labelled`: a primary button with its label instead, for the page's next step (Just cook's "Next").
   */
  action?: { label: string; onPress: () => void; labelled?: boolean };
  /**
   * The add action steps aside while the line is written in (the page's search, once tapped): it slides out to the
   * right and fades as the line widens into its room (`motion.dock`), and comes back the same way.
   */
  actionAway?: boolean;
  /**
   * The line steps aside (while rows of the page are selected and the tab bar holds what can be done with them): it
   * slides down out of sight and fades (`motion.dock`), and comes back the same way.
   */
  away?: boolean;
  /** A press anywhere on the paper: the page focuses the line (the paper shows a text cursor). */
  onPressPaper?: () => void;
  /**
   * How tall the line's paper is, and the chips' row and the bar over it with their gap to the line while they show, for
   * the page to keep that room at its end.
   */
  onHeight?: (height: { line: number; chips: number; bar: number }) => void;
  /** Off, it stays where it is while the tabs step away as the page scrolls (the catalog shows it in a page that scrolls). */
  followsTabs?: boolean;
};

/**
 * A page's add line docked at the bottom of the window, on every device: a `ListLine` on a paper of its own (surface,
 * pill, `shadow.floatingBar`), floating `floating.gap` above the tabs (the window less its sides on a phone,
 * `floating.lineWidth` from 640px, centered). While an on-screen keyboard is up it rides on it, the chips' row above the
 * line coming with it, on a solid band; the tab bar steps aside. With a real keyboard nothing moves, and any
 * chips open above the line where it is. On iOS it
 * rides on the keyboard frame by frame; on Android and in a browser it glides to where the keyboard ends (`motion.base`).
 * Put it after the page's content, which keeps the line's room at its end (`onHeight`).
 */
const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export function DockedLine({ children, onKeyboard, chips, bar, above, aboveShown = false, action, actionAway = false, away = false, onPressPaper, onHeight, followsTabs = true }: Props) {
  const layout = useFloatingLayout();
  const width = useWindowWidth();
  // Its bottom edge at rest: the tab bar's top, and the gap
  const rest = layout.bottom + layout.barHeight + floating.gap;
  const [chipsHeight, setChipsHeight] = useState(0);
  const [lineHeight, setLineHeight] = useState(0);
  const [barHeight, setBarHeight] = useState(0);
  const hasChips = Boolean(chips);
  const showBar = Boolean(bar) && !onKeyboard;
  useEffect(() => {
    onHeight?.({ line: lineHeight, chips: hasChips ? chipsHeight : 0, bar: showBar ? barHeight : 0 });
  }, [lineHeight, chipsHeight, hasChips, barHeight, showBar, onHeight]);
  // While its page is in front, the tab bar puts what it shows above itself (timer chips, a toast) above all of this
  const room = away || !lineHeight ? 0 : lineHeight + (hasChips ? chipsHeight : 0) + (showBar ? barHeight : 0) + floating.lineGap;
  useFocusEffect(
    useCallback(() => {
      setFloatingDockRoom(room);
      return () => setFloatingDockRoom(0);
    }, [room]),
  );

  // On a phone the page fades out behind the line alone, over its height (see `lineRow`). From 640px the page's rows go
  // on beside the line, which would cut them in half, so there it has the band with its fade. With something over it (the bar, the
  // chips, the timers' chips of the tab bar's `above`) a band reaches up to the top edge of the topmost, so no row shows
  // beside or between them
  const timerChips = useFloatingChipsShown() && !onKeyboard;
  const banded = !layout.compact || showBar || hasChips || timerChips;
  const bandTop = timerChips ? -(floating.lineGap + floating.chipHeight) : 0;
  // On a phone the window less its sides, from 640px `floating.lineWidth`, centered over the tabs
  const lineWidth = layout.compact ? width - layout.left - layout.right : Math.min(floating.lineWidth, width - 2 * pagePadding);
  // The band across the sheet, as the tab bar's: to the window's sides, or the sheet's where a wide browser keeps a scrollbar's room
  const beside = layout.compact ? { left: -layout.left, right: -layout.right } : { left: -(width - lineWidth) / 2, right: -(width - lineWidth) / 2 };
  // Stepping aside: down by its own room and the tab bar's, fading as it goes
  const aside = useToggleValue(away, motion.dock, away, true);
  // The add action beside the line: its width once known, and how far it is there (1) or stepped aside (0). The line's
  // end follows it, so this one is not on the native driver
  // The plus is as wide as it is tall (the line's height) from the first frame, so the line never narrows after it
  const [actionWidth, setActionWidth] = useState(controlHeight);
  const shown = useToggleValue(!actionAway, motion.dock, !actionAway);
  // The band fades in and out with the chips
  const band = useToggleValue(banded, motion.fast, banded, true);
  const filled = useToggleValue(aboveShown, motion.base, aboveShown, true);
  const column = (
    // As the tabs step away while the page scrolls down, the line drops into their place
    <TabsAwayView moves={followsTabs ? 'drop' : undefined} pointerEvents="box-none" style={{ width: lineWidth, alignSelf: 'center' }}>
      <Animated.View
        pointerEvents={away ? 'none' : 'box-none'}
        aria-hidden={away}
        style={{
          opacity: aside.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }),
          transform: [{ translateY: aside.interpolate({ inputRange: [0, 1], outputRange: [0, controlHeight + floating.lineGap] }) }],
        }}
      >
        {/* Behind what stands over the line, and from 640px behind the line too: a solid band in the page's color with a short fade on top, where the page
            scrolls on behind */}
        <Animated.View style={[styles.band, beside, { top: bandTop, opacity: band }]} pointerEvents="none">
          <DockBand />
        </Animated.View>
        {/* The bar while the page is read; Undo floats over it (or, without it, rises over the chips and the line) */}
        <View pointerEvents="box-none">
          {showBar ? (
            <View style={styles.bar} onLayout={(event) => setBarHeight(event.nativeEvent.layout.height)}>
              {bar}
            </View>
          ) : null}
          {above ? (
            <View pointerEvents="box-none" style={styles.above}>
              <Animated.View pointerEvents="none" style={[styles.gapFill, { opacity: filled }]} />
              {above}
            </View>
          ) : null}
        </View>
        <Presence
          items={
            chips
              ? [
                  {
                    key: 'chips',
                    // On the keyboard they come with the line as one piece, like a keyboard's own suggestions: their room is
                    // there at once and they fade in as the line rises (a room of their own opening on the way would be a
                    // second movement). Elsewhere their room opens above the line where it is
                    still: onKeyboard,
                    node: (
                      <View
                        // On a phone they scroll on to the window's edge; from 640px they keep to the line's width
                        style={[styles.chips, !layout.compact && styles.chipsWide]}
                        onLayout={(event) => setChipsHeight(event.nativeEvent.layout.height)}
                        // The line keeps the focus while a chip is pressed (web: a press would otherwise move it away first,
                        // and the chips would go with the keyboard before the press arrived)
                        {...(Platform.OS === 'web' ? ({ onMouseDown: (event: { preventDefault: () => void }) => event.preventDefault() } as object) : {})}
                      >
                        <Appear distance={0} duration={motion.fast}>
                          <ChoiceChips options={layout.compact ? chips.options : chips.options.slice(0, wideChips)} selectedKeys={chips.selectedKeys} onSelect={chips.onSelect} scroll keepKeyboard />
                        </Appear>
                      </View>
                    ),
                  },
                ]
              : []
          }
        />
        {/* All of it is the line: a press anywhere on the paper writes in it, no hover */}
        <View style={styles.lineRow}>
        {/* The line's own backdrop in the page's color, across the page: clear at the line's top edge, solid from its bottom
            edge down past the window's bottom (or behind the keyboard), so the page fades out beside the line's and its
            add action's round ends. The tab bar leaves its own band out while a line is docked (it is drawn over the page, so it would
            cover the line). As the tabs step away it drops with the line */}
        {layout.compact ? (
          <View style={[styles.backdrop, beside]} pointerEvents="none">
            <DockFade />
          </View>
        ) : null}
        <AnimatedPressable
          accessible={false}
          onPress={onPressPaper}
          style={[styles.paper, styles.line, action && { marginEnd: shown.interpolate({ inputRange: [0, 1], outputRange: [0, actionWidth + floating.lineGap] }) }]}
          onLayout={(event) => setLineHeight(event.nativeEvent.layout.height)}
          // Web: a press beside the field never takes the focus from it first (the chips would close and open again)
          {...(Platform.OS === 'web'
            ? ({ onMouseDown: (event: { target: unknown; preventDefault: () => void }) => !/^(INPUT|TEXTAREA)$/.test((event.target as HTMLElement).tagName) && event.preventDefault() } as object)
            : {})}
        >
          <View style={styles.line}>{children}</View>
        </AnimatedPressable>
        {action ? (
          <Animated.View
            pointerEvents={actionAway ? 'none' : 'auto'}
            aria-hidden={actionAway}
            onLayout={(event) => setActionWidth(event.nativeEvent.layout.width)}
            style={[
              styles.action,
              action.labelled && styles.labelledAction,
              {
                opacity: shown,
                transform: [{ translateX: shown.interpolate({ inputRange: [0, 1], outputRange: [spacing.xl, 0] }) }],
              },
            ]}
          >
            {action.labelled ? (
              <Button fit label={action.label} onPress={action.onPress} />
            ) : (
              <IconButton filled flush icon={PlusIcon} label={action.label} onPress={action.onPress} />
            )}
          </Animated.View>
        ) : null}
        </View>
      </Animated.View>
    </TabsAwayView>
  );

  if (Platform.OS === 'ios') return <IOSLift rest={rest} on={onKeyboard}>{column}</IOSLift>;
  return (
    <View style={styles.overlay} pointerEvents="box-none">
      {Platform.OS === 'android' ? <AndroidLift rest={rest} on={onKeyboard}>{column}</AndroidLift> : <WebLift rest={rest} on={onKeyboard}>{column}</WebLift>}
    </View>
  );
}

/**
 * iOS: rides on the keyboard frame by frame, the keyboard gap above it instead of above the tab bar. It keeps riding
 * until the keyboard is all the way down (`on` turns off as it starts to go), so it goes down with it.
 */
function IOSLift({ rest, on, children }: { rest: number; on: boolean; children: ReactNode }) {
  const [riding, setRiding] = useState(on);
  if (on && !riding) setRiding(true);
  useEffect(() => {
    const hidden = KeyboardEvents.addListener('keyboardDidHide', () => setRiding(false));
    return () => hidden.remove();
  }, []);
  return (
    <View style={styles.overlay} pointerEvents="box-none">
      <KeyboardStickyView enabled={riding} offset={{ closed: 0, opened: rest - floating.keyboardGap }} style={{ paddingBottom: rest }}>
        {children}
      </KeyboardStickyView>
    </View>
  );
}

/** Moves its content from `rest` (above the tab bar) to `to` (above the keyboard), over a room's time. */
function useLift(rest: number, to: number | null) {
  const reduce = useLayoutReduceMotion();
  const [lift] = useState(() => new Animated.Value(0));
  const target = to === null ? 0 : to - rest;
  useEffect(() => {
    if (reduce) {
      lift.setValue(target);
      return;
    }
    const glide = Animated.timing(lift, { toValue: target, duration: motion.base, easing: roomCurve, useNativeDriver: Platform.OS !== 'web' });
    glide.start();
    return () => glide.stop();
  }, [target, reduce, lift]);
  return Animated.multiply(lift, -1);
}

/** Android: glides to where the keyboard will end as it starts to move, and back down as it goes. */
function AndroidLift({ rest, on, children }: { rest: number; on: boolean; children: ReactNode }) {
  const [keyboard, setKeyboard] = useState(0);
  useEffect(() => {
    // Where it will end, each time: never a height kept from an earlier keyboard
    const show = KeyboardEvents.addListener('keyboardWillShow', (event) => setKeyboard(event.height));
    const shown = KeyboardEvents.addListener('keyboardDidShow', (event) => setKeyboard(event.height));
    const hide = KeyboardEvents.addListener('keyboardWillHide', () => setKeyboard(0));
    return () => {
      show.remove();
      shown.remove();
      hide.remove();
    };
  }, []);
  const up = on && keyboard >= thinKeyboard;
  const translateY = useLift(rest, up ? keyboard + floating.keyboardGap : null);
  return (
    <Animated.View pointerEvents="box-none" style={{ paddingBottom: rest, transform: [{ translateY }] }}>
      {children}
    </Animated.View>
  );
}

/**
 * Web: a phone's browser either shrinks the whole page for its keyboard (Chrome on Android: nothing is covered, and the
 * window's bottom is the keyboard's top) or only what is visible (iOS Safari: the keyboard covers the page's bottom).
 */
function WebLift({ rest, on, children }: { rest: number; on: boolean; children: ReactNode }) {
  // The line's place is counted from the bottom of the window as tall as it is without a keyboard (`height`); the
  // column itself sits `rest` above the window's bottom (`base` makes up the difference). A browser that shrinks the
  // whole window for its keyboard (Chrome on Android) does it in one jump, after its keys have slid up: the line goes
  // with that jump, to its place on the keyboard (or back above the tab bar), in the same frame, set as the window
  // changes and before React renders. It never glides from where it was then: it would land past its place and drop
  // back, and for a moment the focused line would be outside the window, which the browser answers by scrolling the
  // whole page to it. Only a keyboard that covers the page without shrinking it (iOS Safari) is glided to
  const [base] = useState(() => new Animated.Value(rest));
  const [height] = useState(() => new Animated.Value(rest));
  const restNow = useRef(rest);
  // What the keyboard covers of the page, and how much the window shrank for it (both 0 until it is there: before
  // that the line stays where it is rather than dipping behind the tab bar)
  const [keyboard, setKeyboard] = useState({ covered: 0, shrunk: 0 });
  const shrunkNow = useRef(0);
  // When the window last jumped: what follows from it in the next renders (the keyboard counted as up or down) is set
  // at once too, rather than glided
  const jumpedAt = useRef(-Infinity);
  useLayoutEffect(() => {
    restNow.current = rest;
    base.setValue(rest + shrunkNow.current);
  }, [base, rest]);
  useEffect(() => {
    const viewport = typeof window === 'undefined' ? undefined : window.visualViewport;
    if (!viewport) return;
    let tallest = window.innerHeight;
    const measure = () => {
      // Without a field in focus there is no keyboard: the window is as tall as it is (turned, resized)
      const typing = /^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName ?? '');
      tallest = typing ? Math.max(tallest, window.innerHeight) : window.innerHeight;
      const shrunk = tallest - window.innerHeight;
      const covered = Math.max(0, Math.round(window.innerHeight - viewport.height - viewport.offsetTop));
      if (shrunk !== shrunkNow.current) {
        shrunkNow.current = shrunk;
        jumpedAt.current = performance.now();
        base.setValue(restNow.current + shrunk);
        // Where it will most likely be once React has rendered (a keyboard up for a field: on it); corrected then, at once
        height.stopAnimation();
        height.setValue(shrunk >= thinKeyboard ? covered + shrunk + floating.keyboardGap : restNow.current + shrunk);
      }
      setKeyboard({ covered, shrunk });
    };
    measure();
    viewport.addEventListener('resize', measure);
    viewport.addEventListener('scroll', measure);
    window.addEventListener('resize', measure);
    return () => {
      viewport.removeEventListener('resize', measure);
      viewport.removeEventListener('scroll', measure);
      window.removeEventListener('resize', measure);
    };
  }, [base, height]);
  const up = on && keyboard.covered + keyboard.shrunk >= thinKeyboard;
  const reduce = useLayoutReduceMotion();
  // Where it is meant to be: on the keyboard, or above the tab bar of the window as it is now
  const target = up ? keyboard.covered + keyboard.shrunk + floating.keyboardGap : rest + keyboard.shrunk;
  const wasUp = useRef(up);
  useEffect(() => {
    const moving = up || wasUp.current;
    wasUp.current = up;
    // Away from the keyboard (a window resized while typing with a real one), or just after the window jumped, it is
    // simply there
    if (reduce || !moving || performance.now() - jumpedAt.current < jumpTime) {
      height.stopAnimation();
      height.setValue(target);
      return;
    }
    const glide = Animated.timing(height, { toValue: target, duration: motion.base, easing: roomCurve, useNativeDriver: false });
    glide.start();
    return () => glide.stop();
  }, [target, up, reduce, height]);
  const translateY = Animated.subtract(base, height);
  return (
    <Animated.View pointerEvents="box-none" style={{ paddingBottom: rest, transform: [{ translateY }] }}>
      {children}
    </Animated.View>
  );
}

// How long after the window jumped for a keyboard what follows from it still counts as part of that jump
const jumpTime = 400;

// From 640px the chips keep to the line's width without scrolling (a mouse can't see a row scroll): the first few, whole
const wideChips = 3;

/** The room the paper keeps after the words. */
export const paperEnd = 18;

/** The room the chips' row takes over the line, its gap included: a page keeps it on the keyboard even while there are none. */
export const dockedChipsRoom = controlMetrics('small').height + floating.lineGap;

const styles = StyleSheet.create({
  overlay: { ...StyleSheet.absoluteFill, justifyContent: 'flex-end' },
  // Down past the window's bottom, or behind the keyboard (the column ends with the line)
  band: { position: 'absolute', bottom: -400 },
  backdrop: { position: 'absolute', top: 0, bottom: -400 },
  // The bar keeps the dock's one gap to the line
  bar: { paddingBottom: floating.lineGap },
  // What rises above the line (Undo) keeps the same gap, over the bar where there is one, so nothing moves for it
  above: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingBottom: floating.lineGap },
  // From behind the lower half of what rises to behind the line's upper half
  gapFill: { position: 'absolute', left: 0, right: 0, bottom: -controlHeight / 2, height: controlHeight + floating.lineGap, backgroundColor: colors.background },
  chips: { paddingBottom: floating.lineGap },
  chipsWide: { overflow: 'hidden' },
  // The line's paper: surface, hairline, pill and shadow; the line inside as far in as a row's box is in a list
  paper: {
    minHeight: controlHeight,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s,
    justifyContent: 'center',
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    paddingStart: 14,
    paddingEnd: paperEnd,
    ...shadow.floatingBar,
    ...(Platform.OS === 'web' ? ({ cursor: 'text' } as object) : {}),
  },
  // With the add button beside it, the paper takes what is left of the row
  lineRow: { flexDirection: 'row', alignItems: 'center' },
  labelledAction: { width: 'auto' },
  // The add action beside the line, at the row's end over the room the line leaves it: a round accent plus of the
  // line's height, raised like the line (a hairline edge a shade darker than its fill, and the stronger shadow a dark
  // fill needs, `shadow.chip`)
  action: {
    position: 'absolute',
    end: 0,
    // As tall as the line: the hairline is drawn inside the circle, not around it
    width: controlHeight,
    height: controlHeight,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.pill,
    backgroundColor: colors.accent,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.accentPressed,
    ...shadow.chip,
  },
  line: { flex: 1 },
});

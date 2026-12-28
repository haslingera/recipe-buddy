import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { colors, contentEdge, controlHeight, floating, motion, pagePadding, radius, spacing } from '@/theme';

import { Appear } from './Appear';
import { Button } from './Button';
import { ChoiceChips, scrollChipHeight, type ChoiceOption } from './ChoiceChips';
import { dockRise, setFloatingDockRoom, useFloatingChipsShown, useFloatingLayout } from './floating';
import { FocusHalo, focusedFrame } from './FocusHalo';
import { KeyboardLift } from './KeyboardLift';
import { Presence } from './Presence';
import { TabsAwayView } from './TabsAwayView';
import { DockOutline } from './DockOutline';
import { IconButton } from './IconButton';
import { PlusIcon, type Icon } from './icons';
import { useKeyboardLeaving } from './keyboardKind';
import { LineFocus } from './ListLine';
import { controlMetrics, outlineWidth } from './size';
import { useToggleValue } from './useToggleValue';
import { Animated } from './animated';
import { useWindowWidth } from './useCompact';

type Props = {
  /** The line itself: a `ListLine` (mark `add`). It stays mounted wherever the dock is, so it keeps the focus. */
  children: ReactNode;
  /**
   * An on-screen keyboard is up while a line of the page is written: the dock rides on it, with the chips above the line,
   * and the tab bar steps aside. Off, it is docked at the sheet's end over the tab bar.
   */
  onKeyboard: boolean;
  /**
   * The chips above the line while one writes (suggestions; the grocery list gives them only on an on-screen keyboard): their room opens when they are given and
   * closes when they go. A press on one leaves the focus (and the keyboard) where it is.
   */
  chips?: {
    options: ChoiceOption[];
    selectedKeys?: string[];
    onSelect: (key: string) => void;
    /** From 640px too all of them are there, on to the window's edge, not only the first three: answers to a question rather than suggestions. */
    all?: boolean;
  };
  /** The chips' room stays open while there are none for a moment (an answer is on its way), so the line and the page don't move. */
  keepChipsRoom?: boolean;
  /**
   * A row that stays above the line while the page is read, e.g. the grocery list's switch for what was ticked off: on
   * the page's color, so the page scrolls on behind it, `floating.lineGap` over the line. It steps aside while an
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
   * The page's add action beside the line: an accent plus of the line's height and corners (`IconButton filled docked`),
   * its label the accessible name ("Add recipe", "Add cookbook"). With `words` it
   * is a button that says its label, as wide as that: the way on in a page's steps ("Next"). That one never steps aside.
   */
  action?: { label: string; onPress: () => void; words?: boolean; disabled?: boolean; /** Instead of the plus, e.g. an arrow that sends a message. */ icon?: Icon };
  /** Nothing can be written for now: the paper lies flat and grey. Give the `ListLine` in it `off` too. */
  off?: boolean;
  /**
   * The add action steps aside: it slides out to the right and fades as the line widens into its room (`motion.dock`),
   * and comes back the same way.
   */
  actionAway?: boolean;
  /**
   * It steps aside and comes back with the on-screen keyboard (the page's search on a touch screen): in one step, together
   * with the line. A width that glides is laid out again in every frame, just as the keyboard moves.
   */
  actionStill?: boolean;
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
 * A page's add line docked at the sheet's end, on every device: a `ListLine` on a paper that looks like a `TextField`,
 * `floating.inset` above the sheet's edge and as wide as the page's content. While an on-screen keyboard is up it rides
 * on it, `floating.keyboardGap` above it, the chips' row above the line coming with it; the tab bar steps aside. With a real keyboard nothing moves, and any
 * chips open above the line where it is. On iOS it
 * rides on the keyboard frame by frame; on Android and in a browser it is where the keyboard ends in one step, the chips
 * with it, so nothing of the page moves while the keyboard does (`KeyboardLift`).
 * Put it after the page's content, which keeps the line's room at its end (`onHeight`).
 */
export function DockedLine({ children, onKeyboard: writing, chips: givenChips, keepChipsRoom = false, bar, above, aboveShown = false, action, off = false, actionAway: awayNow = false, actionStill = false, away = false, onPressPaper, onHeight, followsTabs = true }: Props) {
  // In a browser the focus is gone a moment before the keyboard is (`useKeyboardLeaving`): until then the line stays on
  // it with the chips it had, and all of it goes in one step
  const leaving = useKeyboardLeaving();
  const [held, setHeld] = useState<{ chips: Props['chips'] } | null>(null);
  if (writing ? held === null || held.chips !== givenChips : held !== null && !leaving) setHeld(writing ? { chips: givenChips } : null);
  const staying = !writing && leaving && held !== null;
  const onKeyboard = writing || staying;
  const chips = staying ? held.chips : givenChips;
  const actionAway = awayNow || (actionStill && staying);
  const layout = useFloatingLayout();
  const width = useWindowWidth();
  // Its bottom edge at rest: inside the sheet's end
  const rest = layout.bottom + dockRise;
  const [focused, setFocused] = useState(false);
  const [chipsHeight, setChipsHeight] = useState(0);
  const [lineHeight, setLineHeight] = useState(0);
  const [barHeight, setBarHeight] = useState(0);
  const hasChips = Boolean(chips) || keepChipsRoom;
  // Other answers fade in as new ones; suggestions change while one types, and stay
  const fresh = chips?.all ? chips.options.map(({ key }) => key).join() : 'chips';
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

  // The line has the page's color along its outline (see `lineRow`). Behind the timers' chips over it (the tab bar's
  // `above`) it goes on up to their middle (above that they have their own), fading with them, behind the bar to its top edge
  const timerChips = useFloatingChipsShown() && !onKeyboard;
  const underTimers = useToggleValue(timerChips, motion.base, undefined, true, onKeyboard);
  // As wide as the page's content
  const lineWidth = layout.compact ? width - layout.left - layout.right : width - 2 * contentEdge(width);
  // Across the sheet, to the window's sides
  const sides = layout.compact ? { left: layout.left, right: layout.right } : { left: contentEdge(width), right: contentEdge(width) };
  const beside = { left: -sides.left, right: -sides.right };
  // Stepping aside: down by its own room and the tab bar's, fading as it goes
  const aside = useToggleValue(away, motion.dock, away, true);
  // The add action beside the line: its width once known, and how far it is there (1) or stepped aside (0). The line's
  // end follows it, so this one is not on the native driver
  // The plus is as wide as it is tall (the line's height) from the first frame, so the line never narrows after it
  const [actionWidth, setActionWidth] = useState(controlHeight);
  const shown = useToggleValue(!actionAway, motion.dock, !actionAway);
  // `actionStill`: drawn as it is with the line's own update, rather than set a moment after it
  const actionAt = (there: number, gone: number) => (actionStill ? (actionAway ? gone : there) : shown.interpolate({ inputRange: [0, 1], outputRange: [gone, there] }));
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
        {/* Behind what stands over the line */}
        {showBar ? <View style={[styles.solid, beside]} pointerEvents="none" /> : null}
        <Animated.View style={[styles.solid, styles.underTimers, beside, { opacity: underTimers }]} pointerEvents="none" />
        {/* The chips have the page's color along their outline too: this across the page from their middle down, and
            their row's own (`ChoiceChips backdrop`) around its round ends */}
        {hasChips ? <View style={[styles.belowChips, beside]} pointerEvents="none" /> : null}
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
            hasChips
              ? [
                  {
                    key: 'chips',
                    // On the keyboard they come with the line as one piece, like a keyboard's own suggestions: their room is
                    // there at once (a room of their own opening on the way would be a second movement). Elsewhere their
                    // room opens above the line where it is
                    still: onKeyboard,
                    node: (
                      <View
                        // On a phone they scroll on to the window's edge; from 640px they keep to the line's width
                        style={[styles.chips, !layout.compact && (chips?.all ? { marginEnd: beside.right + pagePadding } : styles.chipsWide)]}
                        onLayout={(event) => setChipsHeight(event.nativeEvent.layout.height)}
                        // The line keeps the focus while a chip is pressed (web: a press would otherwise move it away first,
                        // and the chips would go with the keyboard before the press arrived)
                        {...(Platform.OS === 'web' ? ({ onMouseDown: (event: { preventDefault: () => void }) => event.preventDefault() } as object) : {})}
                      >
                        {chips ? (
                          <Appear key={fresh} distance={0} duration={motion.fast}>
                            <ChoiceChips options={layout.compact || chips.all ? chips.options : chips.options.slice(0, wideChips)} selectedKeys={chips.selectedKeys} onSelect={chips.onSelect} scroll keepKeyboard backdrop />
                          </Appear>
                        ) : (
                          <View style={styles.noChips} />
                        )}
                      </View>
                    ),
                  },
                ]
              : []
          }
        />
        {/* All of it is the line: a press anywhere on the paper writes in it, no hover */}
        <View style={styles.lineRow}>
        {/* The line's own backdrop in the page's color, solid along the outline of the line and its add action, from their
            middle across the page and down past the window's bottom (or behind the keyboard); the sheet's end is drawn over
            it. As the tabs step away it goes down with the line */}
        <View style={[styles.backdrop, beside]} pointerEvents="none">
          <DockOutline left={sides.left} right={sides.right} height={lineHeight || controlHeight} />
        </View>
        <Animated.View style={[styles.line, action && !action.words && { marginEnd: actionAt(actionWidth + floating.lineGap, 0) }]}>
        <FocusHalo visible={focused} />
        <Pressable
          accessible={false}
          onPress={off ? undefined : onPressPaper}
          style={[styles.paper, off && styles.off, focused && focusedFrame]}
          // The web's CSS shows hover and focus on the frame, as on a text field (WebStyles)
          {...(Platform.OS === 'web' && !off ? ({ dataSet: { fieldFrame: 'true' } } as object) : {})}
          onLayout={(event) => setLineHeight(event.nativeEvent.layout.height)}
          // Web: a press beside the field never takes the focus from it first (the chips would close and open again)
          {...(Platform.OS === 'web'
            ? ({ onMouseDown: (event: { target: unknown; preventDefault: () => void }) => !/^(INPUT|TEXTAREA)$/.test((event.target as HTMLElement).tagName) && event.preventDefault() } as object)
            : {})}
        >
          <View style={styles.line}>
            <LineFocus.Provider value={setFocused}>{children}</LineFocus.Provider>
          </View>
        </Pressable>
        </Animated.View>
        {action?.words ? (
          <View
            style={styles.words}
            // As the paper: a press never takes the focus from the line first (it would drop with the keyboard under the finger)
            {...(Platform.OS === 'web' ? ({ onMouseDown: (event: { preventDefault: () => void }) => event.preventDefault() } as object) : {})}
          >
            <Button fit docked label={action.label} onPress={action.onPress} disabled={action.disabled} />
          </View>
        ) : action ? (
          <Animated.View
            pointerEvents={actionAway ? 'none' : 'auto'}
            aria-hidden={actionAway}
            onLayout={(event) => setActionWidth(event.nativeEvent.layout.width)}
            style={[styles.action, { opacity: actionAt(1, 0), transform: [{ translateX: actionAt(0, spacing.xl) }] }]}
          >
            <IconButton filled flush docked icon={action.icon ?? PlusIcon} label={action.label} onPress={action.onPress} />
          </Animated.View>
        ) : null}
        </View>
      </Animated.View>
    </TabsAwayView>
  );

  return <KeyboardLift rest={rest} on={onKeyboard}>{column}</KeyboardLift>;
}

// From 640px the chips keep to the line's width without scrolling (a mouse can't see a row scroll): the first few, whole
const wideChips = 3;

/** The room the paper keeps before its icon and after the words, inside its border (`TextField`). */
export const paperEnd = 14;

/** The room the chips' row takes over the line, its gap included: a page keeps it on the keyboard even while there are none. */
export const dockedChipsRoom = controlMetrics('small').height + floating.lineGap;

const styles = StyleSheet.create({
  // Down past the window's bottom, or behind the keyboard (the column ends with the line)
  solid: { position: 'absolute', top: 0, bottom: -400, backgroundColor: colors.background },
  underTimers: { top: -(floating.lineGap + floating.chipHeight / 2) },
  backdrop: { position: 'absolute', top: 0, bottom: -400 },
  belowChips: { position: 'absolute', top: scrollChipHeight / 2, bottom: -400, backgroundColor: colors.background },
  // The bar keeps the dock's one gap to the line
  bar: { paddingBottom: floating.lineGap },
  // What rises above the line (Undo) keeps the same gap, over the bar where there is one, so nothing moves for it
  above: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingBottom: floating.lineGap },
  // From behind the lower half of what rises to behind the line's upper half
  gapFill: { position: 'absolute', left: 0, right: 0, bottom: -controlHeight / 2, height: controlHeight + floating.lineGap, backgroundColor: colors.background },
  chips: { paddingBottom: floating.lineGap },
  chipsWide: { overflow: 'hidden' },
  noChips: { height: scrollChipHeight },
  // The line's paper: a text field's frame, its icon as far in as there
  paper: {
    minHeight: controlHeight,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s,
    justifyContent: 'center',
    borderRadius: radius.small,
    backgroundColor: colors.surface,
    borderWidth: outlineWidth,
    borderColor: colors.border,
    paddingStart: paperEnd - outlineWidth,
    paddingEnd: paperEnd,
  },
  off: { backgroundColor: colors.track, ...(Platform.OS === 'web' ? ({ cursor: 'default' } as object) : {}) },
  // With the add button beside it, the paper takes what is left of the row
  lineRow: { flexDirection: 'row', alignItems: 'center' },
  // On the page's own color, as a greyed out one would let the page show through
  words: { marginStart: floating.lineGap, borderRadius: radius.small, backgroundColor: colors.background },
  // The add action beside the line, at the row's end over the room the line leaves it, at its last line where it has grown
  action: { position: 'absolute', end: 0, bottom: 0 },
  line: { flex: 1 },
});

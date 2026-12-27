import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, controlHeight, floating, motion, pagePadding, radius, spacing } from '@/theme';

import { Animated } from './animated';
import { overWindow } from './browserBar';
import { useToggleValue } from './useToggleValue';
import { Button } from './Button';
import { DockBand } from './DockBand';
import { DockFade } from './DockFade';
import { DockOutline } from './DockOutline';
import { dockRise, setFloatingDockRoom, useFloatingChipsShown, useFloatingLayout, useKeyboardShown } from './floating';
import { KeyboardLift } from './KeyboardLift';
import { TabsAwayView } from './TabsAwayView';
import { Text } from './Text';
import { useCompact, useWindowWidth } from './useCompact';

type Answer = {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  /** The keyboard shortcut that gives it, shown in the button ("⌘ Enter", `useSubmitKey`). */
  hint?: string;
  /** `steps` only: something one can do here, but not the way on ("More ideas"): white, like Back. */
  quiet?: boolean;
  /** It is being done. In the heading's row it is only greyed out: a spinner would widen it and push Back aside. */
  busy?: boolean;
};

type Props = {
  /** The answer that leaves things as they are, on the left. Only the first of a page's `steps` has none: there is nothing to go back to. */
  no?: Answer;
  /** The one that does something, on the right. */
  yes: Answer;
  /** A problem with storing an answer, shown right above the buttons. */
  error?: string | null;
  /** ← and → answer too, on the buttons' sides, where there is a keyboard. */
  arrows?: boolean;
  /** Where it sits. A page puts it after its scroll view on a phone (`Screen over`) and under the card from 640px; the catalog shows it in place. */
  placement?: 'page' | 'inline';
  /**
   * The two are the way through a page's steps (Back and Next) on a page with the tab bar, in the same place on every
   * step. `overTabs` docks them on a phone over the tabs, where a `DockedLine` would be: Back a third, Next the rest (all
   * of it on the first step), dropping into the tabs' place with it, and on the on-screen keyboard while one types. `inHeading` is for the row of the step's heading
   * from 640px: part of the page, each as wide as its label.
   */
  steps?: 'overTabs' | 'inHeading';
  /** Forces the phone or the wider shape (the catalog). */
  compact?: boolean;
};

/**
 * The two answers to a question on a card (`QuestionCard`), always in the same place, so one can go through a round
 * with the thumb: half the width each, on a phone docked at the bottom of the window over the same fade as a form's
 * `PageSubmit` (whose `usePageSubmitRoom` leaves the page's end free), from 640px part of the page.
 */
export function AnswerDock({ no, yes, error, arrows = false, placement = 'page', steps, compact: forceCompact }: Props) {
  const layoutCompact = useCompact();
  const compact = forceCompact ?? layoutCompact;
  const insets = useSafeAreaInsets();
  const inline = placement === 'inline';
  useArrows(arrows, no, yes);
  if (steps === 'inHeading') {
    return (
      <View style={styles.answers}>
        {no ? (
          <View style={styles.solid}>
            <Button variant="secondary" label={no.label} onPress={no.onPress} disabled={no.disabled} />
          </View>
        ) : null}
        <View style={yes.quiet && styles.solid}>
          <Button fit variant={yes.quiet ? 'secondary' : 'primary'} label={yes.label} hint={yes.hint} onPress={yes.onPress} disabled={yes.disabled || yes.busy} />
        </View>
      </View>
    );
  }
  if (steps) return inline ? <StepsRow no={no} yes={yes} /> : <StepsDock no={no} yes={yes} />;

  const answers = (
    <View style={styles.block}>
      {error ? <Text variant="error">{error}</Text> : null}
      <View style={styles.answers}>
        {/* On its own white, as what the page scrolls under it would show through */}
        {no ? (
          <View style={[styles.answer, styles.solid]}>
            <Button variant="secondary" wide label={no.label} onPress={no.onPress} disabled={no.disabled} style={styles.label} />
          </View>
        ) : null}
        <View style={styles.answer}>
          <Button label={yes.label} onPress={yes.onPress} disabled={yes.disabled} style={styles.label} />
        </View>
      </View>
    </View>
  );
  if (!compact) return answers;
  return (
    <View pointerEvents="box-none" style={inline ? styles.dockInline : styles.dock}>
      <View pointerEvents="none" style={styles.backdrop}>
        {error ? <DockBand /> : <DockFade />}
      </View>
      <View pointerEvents="box-none" style={[styles.band, { paddingBottom: pagePadding + (inline ? 0 : insets.bottom) }]}>
        {answers}
      </View>
    </View>
  );
}

/** Back a third of the width, Next the rest. */
function StepsRow({ no, yes }: { no?: Answer; yes: Answer }) {
  return (
    <View style={styles.answers}>
      {no ? (
        <View style={[styles.answer, styles.solidDocked]}>
          <Button docked variant="secondary" wide label={no.label} onPress={no.onPress} disabled={no.disabled} style={styles.label} />
        </View>
      ) : null}
      <View style={[styles.next, yes.quiet && styles.solidDocked]}>
        <Button
          variant={yes.quiet ? 'secondary' : 'primary'}
          wide={yes.quiet}
          docked
          label={yes.label}
          onPress={yes.onPress}
          disabled={yes.disabled}
          busy={yes.busy}
          style={styles.label}
        />
      </View>
    </View>
  );
}

/** Back and Next over the tab bar, on the page's color along their outline, following the tabs as they step away and riding on the on-screen keyboard. */
function StepsDock({ no, yes }: { no?: Answer; yes: Answer }) {
  const layout = useFloatingLayout();
  const width = useWindowWidth();
  // The tab bar draws nothing behind it and puts what it shows over itself (timer chips) above the buttons
  useFocusEffect(
    useCallback(() => {
      setFloatingDockRoom(controlHeight + floating.lineGap);
      return () => setFloatingDockRoom(0);
    }, []),
  );
  // While one types the tabs step aside and the buttons ride on the on-screen keyboard
  const keyboardUp = useKeyboardShown();
  const chips = useFloatingChipsShown() && !keyboardUp;
  const underChips = useToggleValue(chips, motion.base, undefined, true, keyboardUp);
  const beside = { left: -layout.left, right: -layout.right };
  return (
    <KeyboardLift rest={layout.bottom + dockRise} on={keyboardUp}>
      <TabsAwayView moves="drop" pointerEvents="box-none" style={{ width: width - layout.left - layout.right, alignSelf: 'center' }}>
        {/* Behind the timers' chips over it (which have their own outline) from their middle down, fading with them */}
        <Animated.View pointerEvents="none" style={[styles.underChips, beside, { opacity: underChips }]} />
        <View pointerEvents="none" style={[styles.toBottom, beside]}>
          <DockOutline left={layout.left} right={layout.right} />
        </View>
        {/* In a browser a press would take the focus from the field first, and the button would drop with the keyboard from
            under the finger before the press arrived */}
        <View pointerEvents="box-none" {...(keyboardUp && Platform.OS === 'web' ? ({ onMouseDown: (event: { preventDefault: () => void }) => event.preventDefault() } as object) : {})}>
          <StepsRow no={no} yes={yes} />
        </View>
      </TabsAwayView>
    </KeyboardLift>
  );
}

function useArrows(on: boolean, no: Answer | undefined, yes: Answer) {
  useEffect(() => {
    if (!on || Platform.OS !== 'web') return;
    const onKey = (event: KeyboardEvent) => {
      // With a modifier the arrows are the browser's (back, forward)
      if (event.repeat || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      const answer = event.key === 'ArrowLeft' ? no : event.key === 'ArrowRight' ? yes : null;
      if (!answer || answer.disabled) return;
      event.preventDefault();
      answer.onPress();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [on, no, yes]);
}

const styles = StyleSheet.create({
  dock: { ...overWindow, left: 0, right: 0, bottom: 0 },
  dockInline: { alignSelf: 'stretch' },
  // From the top edge of the answers (or the error over them) to the window's bottom
  backdrop: { ...StyleSheet.absoluteFill, top: spacing.m },
  band: { paddingHorizontal: pagePadding, paddingTop: spacing.m },
  block: { gap: spacing.s },
  answers: { flexDirection: 'row', gap: spacing.s },
  answer: { flex: 1, minWidth: 0 },
  // A long German label (“Zusammenlegen”) fits half a narrow phone
  label: { paddingHorizontal: spacing.s },
  // Down past the window's bottom, as a docked line's
  toBottom: { position: 'absolute', top: 0, bottom: -400 },
  underChips: { position: 'absolute', top: -(floating.lineGap + floating.chipHeight / 2), height: floating.lineGap + floating.chipHeight / 2 + controlHeight / 2, backgroundColor: colors.background },
  next: { flex: 2, minWidth: 0, borderRadius: radius.small, backgroundColor: colors.background },
  solidDocked: { backgroundColor: colors.surface, borderRadius: radius.small },
  solid: { backgroundColor: colors.surface, borderRadius: radius.pill },
});

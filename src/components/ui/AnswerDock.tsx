import { useEffect } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, pagePadding, radius, spacing } from '@/theme';

import { Button } from './Button';
import { DockBand } from './DockBand';
import { DockFade } from './DockFade';
import { Text } from './Text';
import { useCompact } from './useCompact';

type Answer = { label: string; onPress: () => void; disabled?: boolean };

type Props = {
  /** The answer that leaves things as they are, on the left. */
  no: Answer;
  /** The one that does something, on the right. */
  yes: Answer;
  /** A problem with storing an answer, shown right above the buttons. */
  error?: string | null;
  /** ← and → answer too, on the buttons' sides, where there is a keyboard. */
  arrows?: boolean;
  /** Where it sits. A page puts it after its scroll view on a phone (`Screen over`) and under the card from 640px; the catalog shows it in place. */
  placement?: 'page' | 'inline';
  /** Forces the phone or the wider shape (the catalog). */
  compact?: boolean;
};

/**
 * The two answers to a question on a card (`QuestionCard`), always in the same place, so one can go through a round
 * with the thumb: half the width each, on a phone docked at the bottom of the window over the same fade as a form's
 * `PageSubmit` (whose `usePageSubmitRoom` leaves the page's end free), from 640px part of the page.
 */
export function AnswerDock({ no, yes, error, arrows = false, placement = 'page', compact: forceCompact }: Props) {
  const layoutCompact = useCompact();
  const compact = forceCompact ?? layoutCompact;
  const insets = useSafeAreaInsets();
  const inline = placement === 'inline';
  useArrows(arrows, no, yes);

  const answers = (
    <View style={styles.block}>
      {error ? <Text variant="error">{error}</Text> : null}
      <View style={styles.answers}>
        {/* On its own white, as what the page scrolls under it would show through */}
        <View style={[styles.answer, styles.solid]}>
          <Button variant="secondary" wide label={no.label} onPress={no.onPress} disabled={no.disabled} style={styles.label} />
        </View>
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

function useArrows(on: boolean, no: Answer, yes: Answer) {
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
  dock: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  dockInline: { alignSelf: 'stretch' },
  // From the top edge of the answers (or the error over them) to the window's bottom
  backdrop: { ...StyleSheet.absoluteFill, top: spacing.m },
  band: { paddingHorizontal: pagePadding, paddingTop: spacing.m },
  block: { gap: spacing.s },
  answers: { flexDirection: 'row', gap: spacing.s },
  answer: { flex: 1, minWidth: 0 },
  // A long German label (“Zusammenlegen”) fits half a narrow phone
  label: { paddingHorizontal: spacing.s },
  solid: { backgroundColor: colors.surface, borderRadius: radius.pill },
});

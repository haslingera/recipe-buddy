import { useEffect, type ComponentRef, type Ref } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { controlHeight, pagePadding, spacing } from '@/theme';

import { overWindow } from './browserBar';
import { Button } from './Button';
import { DockBand } from './DockBand';
import { DockFade } from './DockFade';
import { useKeyboardShown } from './floating';
import { usePageScroll, type PageScroll } from './scrollContext';
import { Text } from './Text';
import { useCompact } from './useCompact';

type Props = {
  /** "Save", "Save changes". */
  label: string;
  onPress: () => void;
  busy?: boolean;
  /** The keyboard shortcut, shown in the button where there is a keyboard ("⌘ Enter"). */
  hint?: string;
  /** A problem with saving that has no field of its own, shown right above the button on a phone. */
  error?: string | null;
  /** Where it sits. A page puts it after its scroll view on a phone and in its title's line from 640px; the catalog shows it in place. */
  placement?: 'page' | 'inline';
  /** Forces the phone or the wider shape (the catalog). */
  compact?: boolean;
  ref?: Ref<ComponentRef<typeof View>>;
};

/**
 * The one Save button of a form page, always in reach, like a page's add button: on a phone docked at the bottom of the
 * window, full width, floating over the page, which fades out behind it over the button's own height and is solid below (`DockFade`;
 * with an error over the button a solid band reaches up to the error, `DockBand`), and above the keyboard while it is up;
 * from 640px part of the page, on the title's line at the content's right edge, scrolling away with the title (the page
 * puts it in its `PageHeader`'s `action`; ⌘/Ctrl+Enter saves from anywhere), and once the title has gone under the
 * back-to line a small copy of it is at the line's end (`LineCopy` in the page's `Screen header` `joinedTrailing`). On a phone the page leaves room for it
 * at its end with `usePageSubmitRoom`. On iOS and Android a focused field is kept above it, as the system only keeps one clear of the keyboard: the page passes
 * it as its `Screen`'s `over`, and it tells that page how much of it it covers (`coverBottom` of `usePageScroll`). On
 * the keyboard it leaves out the room for the home indicator, which the keyboard covers, like the `Composer`.
 */
export function PageSubmit({ label, onPress, busy, hint, error, placement = 'page', compact: forceCompact, ref }: Props) {
  const layoutCompact = useCompact();
  const compact = forceCompact ?? layoutCompact;
  const insets = useSafeAreaInsets();
  const keyboard = useKeyboardShown();
  const page = usePageScroll();
  const inline = placement === 'inline';

  if (compact) {
    return (
      <View pointerEvents="box-none" style={inline ? styles.dockInline : styles.dock}>
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          {error ? <DockBand /> : <DockFade />}
        </View>
        <View
          pointerEvents="box-none"
          onLayout={inline ? undefined : (event) => coverPage(page, event.nativeEvent.layout.height)}
          style={[styles.band, { paddingBottom: spacing.m + (inline || keyboard ? 0 : insets.bottom) }]}
        >
          {error ? <Text variant="error">{error}</Text> : null}
          <Button ref={ref} label={label} onPress={onPress} busy={busy} disabled={busy} />
        </View>
        {inline ? null : <Uncover page={page} />}
      </View>
    );
  }

  // From 640px: part of the page, on the title's line (the page puts it there, `PageHeader action`), scrolling with it
  return (
    <View pointerEvents="box-none" style={styles.inlineWide}>
      <Button ref={ref} fit label={label} hint={hint} onPress={onPress} busy={busy} disabled={busy} />
    </View>
  );
}

/** How much room a page leaves for its `PageSubmit`: at the end of its content on a phone, so its end scrolls above it. */
export function usePageSubmitRoom(): number {
  const insets = useSafeAreaInsets();
  return controlHeight + spacing.m * 2 + insets.bottom + spacing.xl;
}

// The browser keeps a focused field in view by itself, above its keyboard and clear of what floats over the page
function coverPage(page: PageScroll | null, height: number) {
  if (Platform.OS !== 'web') page?.coverBottom(height);
}

/** Once the button is gone, nothing covers its page any more. */
function Uncover({ page }: { page: PageScroll | null }) {
  useEffect(() => () => coverPage(page, 0), [page]);
  return null;
}

const styles = StyleSheet.create({
  dock: { ...overWindow, left: 0, right: 0, bottom: 0 },
  dockInline: { alignSelf: 'stretch' },
  band: {
    paddingHorizontal: pagePadding,
    gap: spacing.s,
  },
  inlineWide: { flexDirection: 'row' },
});

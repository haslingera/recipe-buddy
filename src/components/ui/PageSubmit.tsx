import { useEffect, useState, type ComponentRef, type Ref } from 'react';
import { Platform, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { controlHeight, pagePadding, pageTopPadding, pageWidth, spacing } from '@/theme';

import { Button } from './Button';
import { Scrim } from './Scrim';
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
  /** Where it sits. A page puts it after its scroll view and it finds its place; the catalog shows it in place. */
  placement?: 'page' | 'inline';
  /** Forces the phone or the wider shape (the catalog). */
  compact?: boolean;
  /** From 640px: the button's size once drawn, for the room beside the title (`useTitleRoom`). */
  onLayout?: (event: { nativeEvent: { layout: { width: number } } }) => void;
  ref?: Ref<ComponentRef<typeof View>>;
};

/**
 * The one Save button of a form page, always in reach, like a page's add button: on a phone docked at the bottom of the
 * window, full width, floating over the page like the tab bar, with the same translucent fade behind it (`Scrim`, from
 * the window's bottom edge to the button's top) so the page scrolls on behind it, and above the keyboard while it is up;
 * from 640px at the top of the page, on the title's line at the content's right edge, staying there while the page
 * scrolls. The page leaves room for it with `usePageSubmitRoom` (its end on a phone, the title's line from 640px). On
 * iOS and Android a focused field is kept above it, as the system only keeps one clear of the keyboard: the page passes
 * it as its `Screen`'s `over`, and it tells that page how much of it it covers (`coverBottom` of `usePageScroll`). On
 * the keyboard it leaves out the room for the home indicator, which the keyboard covers, like the `Composer`.
 */
export function PageSubmit({ label, onPress, busy, hint, error, placement = 'page', compact: forceCompact, onLayout, ref }: Props) {
  const layoutCompact = useCompact();
  const compact = forceCompact ?? layoutCompact;
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const keyboard = useKeyboardShown();
  const page = usePageScroll();
  const inline = placement === 'inline';

  if (compact) {
    return (
      <View pointerEvents="box-none" style={inline ? styles.dockInline : styles.dock}>
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          <Scrim id="pageSubmitScrim" />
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

  // The content is a centered column on a wide window: the button ends on its right edge
  const right = Math.max(0, (width - pageWidth) / 2) + pagePadding;
  return (
    <View
      pointerEvents="box-none"
      onLayout={onLayout}
      style={inline ? styles.inlineWide : [styles.top, { top: pageTopPadding(width), right }]}
    >
      <Button ref={ref} fit label={label} hint={hint} onPress={onPress} busy={busy} disabled={busy} />
    </View>
  );
}

/** How much room a page leaves for its `PageSubmit`: at the end of its content on a phone, so its end scrolls above it. */
export function usePageSubmitRoom(): number {
  const insets = useSafeAreaInsets();
  return controlHeight + spacing.m * 2 + insets.bottom + spacing.xl;
}

/** Keeps the room for the button free beside the title from 640px, measured from the button as it is drawn. */
export function useTitleRoom() {
  const [room, setRoom] = useState(0);
  return {
    spacer: <View style={{ width: room, height: controlHeight }} />,
    measure: (event: { nativeEvent: { layout: { width: number } } }) => setRoom(event.nativeEvent.layout.width),
  };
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
  dock: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  dockInline: { alignSelf: 'stretch' },
  band: {
    paddingHorizontal: pagePadding,
    gap: spacing.s,
  },
  top: { position: 'absolute' },
  inlineWide: { flexDirection: 'row' },
});

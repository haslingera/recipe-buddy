import { useEffect, useState } from 'react';
import { Keyboard, Platform, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { controlHeight, floating, pagePadding, pageWidth, spacing } from '@/theme';

import { useHasTouch } from './interaction';
import { useCompact } from './useCompact';

/**
 * Where the floating tab bar and the add button above it sit, for the window as it is. On a phone the bar spans the
 * window `floating.side` in from its edges; from 640px both end on the right edge of the page's content column, so on a
 * wide screen they stay near the content instead of drifting into the window's corner.
 */
export function useFloatingLayout() {
  const { width } = useWindowDimensions();
  const compact = useCompact();
  const insets = useSafeAreaInsets();
  const bottom = floating.bottom + insets.bottom;
  const barHeight = compact ? floating.barHeight : floating.barHeightWide;
  // The content column is centered and at most pageWidth wide, with pagePadding inside it
  const contentEnd = Math.max(0, (width - pageWidth) / 2) + pagePadding;
  const right = compact ? floating.side + insets.right : contentEnd;
  const actionBottom = bottom + barHeight + floating.gap;
  return {
    compact,
    /** From the window's bottom edge to the bar's. */
    bottom,
    barHeight,
    /** From the window's right edge to the bar's and the add button's right edges. */
    right,
    /** The bar's left edge on a phone; from 640px it has none, as it is only as wide as its tabs. */
    left: compact ? floating.side + insets.left : undefined,
    actionBottom,
    /**
     * Room a page's scroll view leaves free at its end, so its last row can scroll clear of the bar (and the add
     * button, with `action`).
     */
    room: (action: boolean) => (action ? actionBottom + controlHeight : bottom + barHeight) + spacing.xl,
  };
}

/** Which floating controls a page has under it: the tab bar, or the tab bar with an add button above it. */
export type FloatingKind = 'bar' | 'action';

/**
 * True while the on-screen keyboard is up, when the floating controls step aside so they don't ride up on top of it.
 * On iOS and Android the keyboard says so itself. A browser doesn't, so on a touch device a focused text input stands
 * for it; with a mouse and a real keyboard nothing is covered and this stays false.
 */
export function useKeyboardShown(): boolean {
  const touch = useHasTouch();
  const [shown, setShown] = useState(() => Platform.OS === 'web' && typing(document.activeElement));

  useEffect(() => {
    if (Platform.OS !== 'web') {
      // iOS tells before the keyboard moves, Android only once it has
      const show = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow', () => setShown(true));
      const hide = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide', () => setShown(false));
      return () => {
        show.remove();
        hide.remove();
      };
    }
    const onFocusIn = (event: FocusEvent) => setShown(typing(event.target));
    // The focus may move straight to another field, so look at where it went
    const onFocusOut = (event: FocusEvent) => setShown(typing(event.relatedTarget));
    document.addEventListener('focusin', onFocusIn);
    document.addEventListener('focusout', onFocusOut);
    return () => {
      document.removeEventListener('focusin', onFocusIn);
      document.removeEventListener('focusout', onFocusOut);
    };
  }, []);

  // A browser with a mouse and a real keyboard has nothing to cover
  return Platform.OS === 'web' ? touch && shown : shown;
}

/** A text input in the browser, where typing brings up a touch device's keyboard. */
function typing(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);
}

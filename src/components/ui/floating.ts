import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { Keyboard, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { floating, spacing } from '@/theme';

import { useHasTouch } from './interaction';
import type { Icon } from './icons';
import { useCompact } from './useCompact';

/**
 * Where the floating tab bar sits, for the window as it is. The bar and the page's add button (when it has one) are one
 * row, centered in the window: on a phone it spans the window `floating.side` in from its edges, from 640px it is as
 * wide as its tabs and the button.
 */
export function useFloatingLayout() {
  const compact = useCompact();
  const insets = useSafeAreaInsets();
  const bottom = floating.bottom + insets.bottom;
  const barHeight = compact ? floating.barHeight : floating.barHeightWide;
  return {
    compact,
    /** From the window's bottom edge to the bar's. */
    bottom,
    barHeight,
    /** Room between the window's sides and the row of bar and add button on a phone. */
    left: compact ? floating.side + insets.left : 0,
    right: compact ? floating.side + insets.right : 0,
    /** Room a page's scroll view leaves free at its end, so its last row can scroll clear of the bar. */
    room: () => bottom + barHeight + spacing.xl,
  };
}

/** A page's add action, as the tab bar shows it beside itself. */
export type FloatingActionSpec = { label: string; onPress: () => void; icon: Icon };

// The page in front has at most one add action; it is handed to the tab bar, which draws it beside the bar
let action: FloatingActionSpec | null = null;
const actionListeners = new Set<() => void>();

function setAction(next: FloatingActionSpec | null) {
  action = next;
  actionListeners.forEach((listener) => listener());
}

/** While the page is in front, its add action is the one the tab bar shows beside itself. */
export function useRegisterFloatingAction(spec: FloatingActionSpec) {
  const { label, onPress, icon } = spec;
  useFocusEffect(
    useCallback(() => {
      const mine = { label, onPress, icon };
      setAction(mine);
      return () => {
        if (action === mine) setAction(null);
      };
    }, [label, onPress, icon]),
  );
}

/** The add action of the page in front, or null. */
export function useFloatingActionSpec(): FloatingActionSpec | null {
  return useSyncExternalStore(
    (listener) => {
      actionListeners.add(listener);
      return () => {
        actionListeners.delete(listener);
      };
    },
    () => action,
    () => null,
  );
}

/** Which floating controls a page has under it: the tab bar, or the tab bar with an add button beside it. */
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
    const recheck = () => setShown(typing(document.activeElement));
    document.addEventListener('focusin', onFocusIn);
    document.addEventListener('focusout', onFocusOut);
    rechecks.add(recheck);
    return () => {
      document.removeEventListener('focusin', onFocusIn);
      document.removeEventListener('focusout', onFocusOut);
      rechecks.delete(recheck);
    };
  }, []);

  // A browser with a mouse and a real keyboard has nothing to cover
  return Platform.OS === 'web' ? touch && shown : shown;
}

// A browser says nothing when the focused field is removed from the page, so whatever removes one says so here
const rechecks = new Set<() => void>();

/** A focused text field was just removed (web): the keyboard checks again where the focus is. */
export function focusedFieldRemoved() {
  // A moment later, so what came in its place (an add button that was hidden meanwhile) is listening by then
  setTimeout(() => rechecks.forEach((recheck) => recheck()));
}

/** A text input in the browser, where typing brings up a touch device's keyboard. */
function typing(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);
}

// Something docked at the bottom of the window (the `Composer`) takes the floating controls' place while it is open,
// keyboard or not (a computer has none)
let docked = 0;
const dockedListeners = new Set<() => void>();

function subscribeDocked(listener: () => void) {
  dockedListeners.add(listener);
  return () => {
    dockedListeners.delete(listener);
  };
}

/** While the calling component is mounted (and `active`), the tab bar and the add button step aside. */
export function useDockedAtBottom(active = true) {
  useEffect(() => {
    if (!active) return;
    docked += 1;
    dockedListeners.forEach((listener) => listener());
    return () => {
      docked -= 1;
      dockedListeners.forEach((listener) => listener());
    };
  }, [active]);
}

/** Whether the floating controls step aside: the on-screen keyboard is up, or something is docked at the bottom. */
export function useFloatingAside(): boolean {
  const keyboard = useKeyboardShown();
  const isDocked = useSyncExternalStore(
    subscribeDocked,
    () => docked > 0,
    () => false,
  );
  return keyboard || isDocked;
}

// The web's stand-ins for `keyboard.tsx`: what the libraries come down to in a browser (their events never fire there,
// and their views never move), without loading them.
import { useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View, type ViewProps } from 'react-native';

export function KeyboardProvider({ children }: { children: ReactNode }) {
  return <View style={styles.provider}>{children}</View>;
}

/** A plain view: the props that say how to follow the keyboard stay here. */
export function KeyboardAvoidingView({
  behavior,
  keyboardVerticalOffset,
  enabled,
  ...props
}: ViewProps & { behavior?: string; keyboardVerticalOffset?: number; enabled?: boolean }) {
  return <View {...props} />;
}

export function KeyboardStickyView({ offset, enabled, ...props }: ViewProps & { offset?: object; enabled?: boolean }) {
  return <View {...props} />;
}

export const KeyboardChatScrollView = ScrollView;

export const KeyboardEvents = { addListener: () => ({ remove: () => {} }) };

export const KeyboardController = { isVisible: () => false, state: () => ({ height: 0 }) };

export function useSharedValue<T>(initial: T) {
  // Only ever handed to the lift above, which a browser doesn't have
  return useState(() => ({ value: initial, set: (_next: T) => {} }))[0];
}

const styles = StyleSheet.create({ provider: { flex: 1 } });

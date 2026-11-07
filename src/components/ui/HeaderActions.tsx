import type { ReactNode } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import { spacing } from '@/theme';

type Props = {
  children: ReactNode;
  /** Which header slot this goes in: headerLeft or headerRight. */
  side?: 'left' | 'right';
};

/**
 * Wraps the buttons in a header slot. On the web the header leaves no space at its edges, so the buttons
 * would sit at the screen edge; this gives the header the same 16px side padding as the content.
 * iOS and Android place header buttons themselves.
 */
export function HeaderActions({ children, side = 'right' }: Props) {
  return <View style={[styles.actions, side === 'left' ? styles.left : styles.right]}>{children}</View>;
}

const inset = Platform.OS === 'web' ? spacing.l : 0;

const styles = StyleSheet.create({
  actions: { flexDirection: 'row', alignItems: 'center' },
  left: { marginStart: inset },
  right: { marginEnd: inset },
});

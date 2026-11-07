import type { ReactNode } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import { spacing } from '@/theme';

import { iconButtonInset } from './IconButton';

/**
 * Wraps the buttons in the header's right slot (headerRight). On the web the header leaves no space on the
 * right, so the icons would sit at the screen edge; this lines them up with the content instead.
 * iOS and Android place header buttons themselves.
 */
export function HeaderActions({ children }: { children: ReactNode }) {
  return <View style={styles.actions}>{children}</View>;
}

const styles = StyleSheet.create({
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    marginEnd: Platform.OS === 'web' ? spacing.l - iconButtonInset : 0,
  },
});

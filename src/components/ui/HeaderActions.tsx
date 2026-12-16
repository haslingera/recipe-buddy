import type { ReactNode } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import { contentEdge, pagePadding } from '@/theme';

import { IconButton } from './IconButton';
import { useWindowWidth } from './useCompact';

type Props = {
  children: ReactNode;
  /** Which header slot this goes in: headerLeft or headerRight. */
  side?: 'left' | 'right';
};

/**
 * Wraps the buttons in a header slot. On the web the header leaves no space at its edges, so the buttons
 * would sit at the screen edge; this puts the icon of an IconButton on the content's edge (the page padding), the same line
 * as the headings below it. In a window wider than the page that is the content's column, so they are in by as much as
 * it is. iOS and Android place header buttons themselves.
 */
export function HeaderActions({ children, side = 'right' }: Props) {
  const width = useWindowWidth();
  // How much further in the content's edge is than a phone's (`pagePadding`), which `inset` is made for
  const column = Platform.OS === 'web' ? contentEdge(width) - pagePadding : 0;
  return <View style={[styles.actions, side === 'left' ? { marginStart: inset + column } : { marginEnd: inset + column }]}>{children}</View>;
}

// An IconButton has empty space around its icon; the header gives up that much of the 16px
const inset = Platform.OS === 'web' ? pagePadding - (IconButton.size - IconButton.iconSize) / 2 : 0;

const styles = StyleSheet.create({
  actions: { flexDirection: 'row', alignItems: 'center' },
});

import { Platform, ScrollView, StyleSheet, useWindowDimensions, type ScrollViewProps } from 'react-native';

import { motion, pagePadding, pageTopPadding, pageWidth, spacing } from '@/theme';

import { Appear } from './Appear';
import { pageScroll } from './pageScroll';
import { useScreenVisit } from './useScreenVisit';

/**
 * Scrollable screen content with the standard padding and spacing between blocks. On the web, which has no screen
 * transitions of its own, it fades in when the screen opens and each time it is back in view. Nothing moves.
 */
export function Screen({ contentContainerStyle, ...props }: ScrollViewProps) {
  const visit = useScreenVisit();
  const { width } = useWindowDimensions();

  const content = (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={[styles.content, { paddingTop: pageTopPadding(width) }, contentContainerStyle]}
      {...pageScroll}
      {...props}
    />
  );
  // iOS and Android animate between screens themselves; a fade on top would show them twice
  if (Platform.OS !== 'web') return content;

  return (
    <Appear replay={visit} distance={0} duration={motion.fast} style={styles.screen}>
      {content}
    </Appear>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { width: '100%', maxWidth: pageWidth, alignSelf: 'center', padding: pagePadding, gap: spacing.m, paddingBottom: 48 },
});

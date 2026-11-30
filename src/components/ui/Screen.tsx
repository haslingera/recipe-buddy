import { Platform, ScrollView, StyleSheet, useWindowDimensions, type ScrollViewProps } from 'react-native';

import { motion, pagePadding, pageTopPadding, pageWidth, spacing } from '@/theme';

import { Appear } from './Appear';
import { PageBar, usePageBarInContent } from './PageBar';
import { pageScroll } from './pageScroll';
import { useScreenVisit } from './useScreenVisit';

/**
 * Scrollable screen content with the standard padding and spacing between blocks. On the web, which has no screen
 * transitions of its own, it fades in when the screen opens and each time it is back in view. Nothing moves.
 */
type Props = ScrollViewProps & {
  /** On a phone the page's own title is large in the content, right under the bar (the recipe page), not in the bar. */
  titleInContent?: boolean;
};

export function Screen({ contentContainerStyle, titleInContent, children, ...props }: Props) {
  const visit = useScreenVisit();
  const { width } = useWindowDimensions();
  // On a phone-sized web window the navigation bar is the first thing in the content, so it scrolls away with the page
  const barInContent = usePageBarInContent();

  const content = (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={[styles.content, { paddingTop: barInContent ? spacing.xs : pageTopPadding(width, titleInContent) }, contentContainerStyle]}
      {...pageScroll}
      {...props}
    >
      <PageBar titleInContent={titleInContent} />
      {children}
    </ScrollView>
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

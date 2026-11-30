import { ScrollView, StyleSheet, useWindowDimensions, type ScrollViewProps } from 'react-native';

import { pagePadding, pageTopPadding, pageWidth, spacing } from '@/theme';

import { useCollapsingTitle } from './CollapsingTitle';
import { pageScroll } from './pageScroll';

/**
 * Scrollable screen content with the standard padding and spacing between blocks. The page itself does not animate:
 * iOS and Android have the native stack's transition, and the web shows the page at once.
 */
type Props = ScrollViewProps & {
  /** On a phone the page's own title is large in the content, right under the bar (the recipe page), not in the bar. */
  titleInContent?: boolean;
};

export function Screen({ contentContainerStyle, titleInContent, children, ...props }: Props) {
  const { width } = useWindowDimensions();
  const collapsing = useCollapsingTitle();

  return (
    <>
      {collapsing.bar}
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[styles.content, { paddingTop: pageTopPadding(width, titleInContent) }, contentContainerStyle]}
        {...pageScroll}
        {...collapsing.scrollProps}
        {...props}
      >
        {collapsing.wrap(children)}
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  content: { width: '100%', maxWidth: pageWidth, alignSelf: 'center', padding: pagePadding, gap: spacing.m, paddingBottom: 48 },
});

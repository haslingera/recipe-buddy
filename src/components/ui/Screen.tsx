import { ScrollView, StyleSheet, useWindowDimensions, type ScrollViewProps } from 'react-native';

import { pagePadding, pageTopPadding, pageWidth, spacing } from '@/theme';

import { useCollapsingTitle } from './CollapsingTitle';
import { FloatingAction, SelectionControls, type SelectionProps } from './FloatingAction';
import { useFloatingLayout, type FloatingKind } from './floating';
import { pageScroll } from './pageScroll';

/**
 * Scrollable screen content with the standard padding and spacing between blocks. The page itself does not animate:
 * iOS and Android have the native stack's transition, and the web shows the page at once.
 */
type Props = ScrollViewProps & {
  /** On a phone the page's own title is large in the content, right under the bar (the recipe page), not in the bar. */
  titleInContent?: boolean;
  /** The page has the floating tab bar under it (`bar`), or the bar and an add button (`action`): its end leaves room for them. */
  floating?: FloatingKind;
  /** The page's add action, floating above the tab bar (`FloatingAction`). Implies `floating="action"`. */
  action?: { label: string; onPress: () => void };
  /**
   * `end`: the content sits at the end of the page while it is short and the page opens scrolled to its end, following
   * what is added there (the grocery list on a phone, where the thumb is).
   */
  anchor?: 'end';
  /** With `anchor="end"`: changes whenever something is added at the end (or the room under it changes), which the page then follows. */
  endKey?: unknown;
  /** While several rows of the page's list are selected: Select all and Cancel take the add action's place (`SelectionControls`). */
  selection?: SelectionProps | null;
};

export function Screen({ contentContainerStyle, titleInContent, floating: under, action, anchor, endKey, selection, children, ...props }: Props) {
  const floating: FloatingKind | undefined = action ? 'action' : under;
  const { width } = useWindowDimensions();
  const layout = useFloatingLayout();
  const collapsing = useCollapsingTitle({ anchorEnd: anchor === 'end', endKey });

  return (
    <>
      {collapsing.bar}
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[
          styles.content,
          { paddingTop: pageTopPadding(width, titleInContent) },
          floating && { paddingBottom: layout.room(floating) },
          anchor === 'end' && styles.atEnd,
          contentContainerStyle,
        ]}
        {...pageScroll}
        {...collapsing.scrollProps}
        {...props}
      >
        {collapsing.wrap(children)}
      </ScrollView>
      {selection ? <SelectionControls {...selection} /> : action ? <FloatingAction label={action.label} onPress={action.onPress} /> : null}
    </>
  );
}

const styles = StyleSheet.create({
  atEnd: { flexGrow: 1, justifyContent: 'flex-end' },
  content: { width: '100%', maxWidth: pageWidth, alignSelf: 'center', padding: pagePadding, gap: spacing.m, paddingBottom: 48 },
});

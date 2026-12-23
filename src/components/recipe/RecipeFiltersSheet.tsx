import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button, Sheet, Text } from '@/components/ui';
import { useLanguage } from '@/i18n';
import { activeFilters, anyFilter, noFilters, type RecipeFilters } from '@/lib/recipeFilters';
import { spacing } from '@/theme';

import { RecipeFilterScroller, type RecipeFilterRowsProps } from './RecipeFilterRows';

type Props = Pick<RecipeFilterRowsProps, 'tags' | 'ingredients' | 'onHoldTag' | 'initialTyped'> & {
  /** What the list is filtered by as the sheet opens. */
  chosen: RecipeFilters;
  /** The button was pressed: the list is to be filtered by this. */
  onApply: (filters: RecipeFilters) => void;
  /** How many recipes would show, on the button. */
  countOf: (filters: RecipeFilters) => number;
  /** Closed without the button: the list stays as it was. */
  onClose: () => void;
};

/**
 * The overview's filters, at every width. What is chosen here only counts once the button is pressed, so nothing moves
 * behind the sheet; the button says how many recipes it will show. While an ingredient is typed the sheet rides on the
 * keyboard, and its rows show their end: the field and what it finds.
 */
export function RecipeFiltersSheet({ chosen, onApply, countOf, onClose, ...rows }: Props) {
  const { t } = useLanguage();
  const [draft, setDraft] = useState(chosen);
  const filters = activeFilters(draft, rows.tags, rows.ingredients);
  const count = countOf(filters);
  return (
    <Sheet shrinks onClose={onClose} closeLabel={t('common.close')}>
      <Text variant="heading">{t('filters.ask')}</Text>
      <RecipeFilterScroller {...rows} filters={filters} onChange={setDraft} style={styles.scroll} contentContainerStyle={styles.content} />
      <View style={styles.actions}>
        <Button
          label={count === 0 ? t('filters.none') : count === 1 ? t('filters.showOne') : t('filters.showMany', { count })}
          onPress={() => onApply(filters)}
        />
        <Button variant="text" wide label={t('filters.clear')} disabled={!anyFilter(filters)} onPress={() => setDraft(noFilters)} />
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  // To the sheet's edges and a little above and below, so nothing cuts off a field's focus ring
  scroll: { flexGrow: 0, flexShrink: 1, marginHorizontal: -spacing.xl, marginVertical: -spacing.xs },
  content: { paddingHorizontal: spacing.xl, paddingVertical: spacing.xs },
  actions: { gap: spacing.s },
});

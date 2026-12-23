import { StyleSheet, View } from 'react-native';

import { Button, Sheet, Text } from '@/components/ui';
import { useLanguage } from '@/i18n';
import { anyFilter, noFilters } from '@/lib/recipeFilters';
import { spacing } from '@/theme';

import { RecipeFilterScroller, type RecipeFilterRowsProps } from './RecipeFilterRows';

type Props = Omit<RecipeFilterRowsProps, 'onFinding'> & {
  /** How many recipes fit, on the button. */
  count: number;
  onClose: () => void;
};

/**
 * The overview's filters on a phone. The list is behind the sheet, so its button keeps count. While an ingredient is
 * typed the sheet rides on the keyboard, and its rows show their end: the field and what it finds.
 */
export function RecipeFiltersSheet({ count, onClose, ...rows }: Props) {
  const { t } = useLanguage();
  return (
    <Sheet shrinks onClose={onClose} closeLabel={t('common.close')}>
      <Text variant="heading">{t('filters.ask')}</Text>
      <RecipeFilterScroller {...rows} keepsRoom style={styles.scroll} contentContainerStyle={styles.content} />
      <View style={styles.actions}>
        <Button label={count === 0 ? t('filters.none') : count === 1 ? t('filters.showOne') : t('filters.showMany', { count })} onPress={onClose} />
        <Button variant="text" wide label={t('filters.clear')} disabled={!anyFilter(rows.filters)} onPress={() => rows.onChange(noFilters)} />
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

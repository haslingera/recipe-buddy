import { StyleSheet, View } from 'react-native';

import { IconButton, Text, useCompact } from '@/components/ui';
import { XIcon } from '@/components/ui/icons';
import { controlMetrics } from '@/components/ui/size';
import { useLanguage } from '@/i18n';
import { filterSentence, slot, type RecipeFilters } from '@/lib/recipeFilters';
import { controlHeight, spacing, textStyles } from '@/theme';

type Props = {
  filters: RecipeFilters;
  /** The chosen ingredients as they read, in the order of `filters.ingredients`. */
  ingredientNames: string[];
  /** The cross at its end: clears them all. */
  onClear: () => void;
};

/**
 * What the recipes are filtered by, over them, in the person's own voice ("I’m looking for something with garlic, ready in
 * an hour or less"), the chosen words bold, and at the line's end a cross that clears them all. The words are only
 * text: the filter button in the search opens the filters (`RecipeFiltersSheet`). Shown only while something is chosen.
 */
export function FilterSentence({ filters, ingredientNames, onClear }: Props) {
  const { t } = useLanguage();
  const compact = useCompact();
  const parts = filterSentence(filters, ingredientNames, {
    lookingFor: t('filters.lookingFor'),
    lookingForWith: t('filters.lookingForWith', { what: slot }),
    within: t('filters.within', { what: slot }),
    halfHour: t('filters.halfHour'),
    hour: t('filters.hour'),
    atLeast: t('filters.atLeast', { what: slot }),
    exactly: t('filters.exactly', { what: slot }),
    stars: (count) => (count === 5 ? t('filters.starsAll') : count === 1 ? t('filters.starsOne') : t('filters.starsSome', { count })),
    tag: t('filters.tag', { what: slot }),
    tags: t('filters.tags', { what: slot }),
    and: t('filters.and'),
    more: (count) => t('filters.moreChosen', { count }),
  });
  return (
    <View style={[styles.line, compact ? styles.overMenus : styles.underFilterButton]}>
      <Text style={styles.sentence}>
        {parts.map((part, index) =>
          part.chosen ? (
            <Text key={index} variant="bodyStrong">
              {part.text}
            </Text>
          ) : (
            part.text
          ),
        )}
      </Text>
      <IconButton size="small" tone="muted" icon={XIcon} label={t('filters.clear')} onPress={onClear} />
    </View>
  );
}

const styles = StyleSheet.create({
  // The cross stands at the first line's end
  line: { flexDirection: 'row', alignItems: 'flex-start' },
  // On a phone over the rows' menus, which reach as far out
  overMenus: { marginEnd: -spacing.xs },
  // From 640px under the filter button, which is as far in from the search field's end as from its top
  underFilterButton: { marginEnd: (controlHeight - controlMetrics('small').height) / 2 },
  // One line is as tall as the cross
  sentence: { flex: 1, paddingVertical: (controlMetrics('small').height - textStyles.body.lineHeight) / 2 },
});

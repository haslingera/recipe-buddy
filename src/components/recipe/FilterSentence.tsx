import { StyleSheet } from 'react-native';

import { Text } from '@/components/ui';
import { controlMetrics } from '@/components/ui/size';
import { useLanguage } from '@/i18n';
import { filterSentence, slot, type RecipeFilters } from '@/lib/recipeFilters';
import { textStyles } from '@/theme';

type Props = {
  filters: RecipeFilters;
  /** The chosen ingredients as they read, in the order of `filters.ingredients`. */
  ingredientNames: string[];
};

/**
 * What the recipes are filtered by, over them, in the person's own voice ("I’m looking for something with garlic, ready in
 * an hour or less"), the chosen words bold. Only text: the filter button in the search opens the filters
 * (`RecipeFiltersSheet`). Shown only while something is chosen.
 */
export function FilterSentence({ filters, ingredientNames }: Props) {
  const { t } = useLanguage();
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
  );
}

const styles = StyleSheet.create({
  // One line is as tall as a small control
  sentence: { paddingVertical: (controlMetrics('small').height - textStyles.body.lineHeight) / 2 },
});

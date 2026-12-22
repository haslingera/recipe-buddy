import type { ComponentRef, Ref } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button, IconButton, Tappable, Text } from '@/components/ui';
import { XIcon } from '@/components/ui/icons';
import { controlMetrics } from '@/components/ui/size';
import { useLanguage } from '@/i18n';
import { anyFilter, filterSentence, slot, type RecipeFilters } from '@/lib/recipeFilters';
import { colors, radius, textStyles } from '@/theme';

type Props = {
  filters: RecipeFilters;
  /** The chosen ingredients as they read, in the order of `filters.ingredients`. */
  ingredientNames: string[];
  /** Opens the filters. */
  onPress: () => void;
  onClear: () => void;
  /** Stays on one line, cut with … (from 640px, so the card under it and the list never move). It wraps otherwise. */
  oneLine: boolean;
  /** The line, to open a card under it. */
  ref?: Ref<ComponentRef<typeof View>>;
};

/**
 * The line over the recipes that filters them: "What do you feel like?" while nothing is chosen, then a sentence with
 * what is ("Something with garlic, in an hour or less"), the chosen words in blueberry. Pressing it opens the filters
 * (`RecipeFilterRows`), the cross clears them.
 */
export function FilterSentence({ filters, ingredientNames, onPress, onClear, oneLine, ref }: Props) {
  const { t } = useLanguage();
  if (!anyFilter(filters)) {
    return (
      <View ref={ref} collapsable={false} style={styles.line}>
        <Button variant="text" size="small" fit label={t('filters.ask')} onPress={onPress} style={styles.ask} />
      </View>
    );
  }
  const parts = filterSentence(filters, ingredientNames, {
    something: t('filters.something'),
    somethingWith: t('filters.somethingWith', { what: slot }),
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
    <View ref={ref} collapsable={false} style={styles.line}>
      <Tappable size="small" label={parts.map((part) => part.text).join('')} onPress={onPress} style={styles.sentence}>
        <Text numberOfLines={oneLine ? 1 : undefined}>
          {parts.map((part, index) =>
            part.chosen ? (
              <Text key={index} variant="bodyStrong" color={colors.green}>
                {part.text}
              </Text>
            ) : (
              part.text
            ),
          )}
        </Text>
      </Tappable>
      <View style={styles.clear}>
        <IconButton size="small" tone="muted" icon={XIcon} label={t('filters.clear')} onPress={onClear} />
      </View>
    </View>
  );
}

// The room over and under one line in a small control, so the sentence is as tall as the question it replaces
const lineRoom = (controlMetrics('small').height - textStyles.body.lineHeight) / 2;

const styles = StyleSheet.create({
  line: { flexDirection: 'row', alignItems: 'flex-start' },
  // Pulled out by the room around their text, so the text lines up with the page
  ask: { marginStart: -Tappable.inset },
  sentence: { flexShrink: 1, marginStart: -Tappable.inset, paddingVertical: lineRoom, borderRadius: radius.medium },
  clear: { marginStart: 'auto', marginEnd: -lineRoom },
});

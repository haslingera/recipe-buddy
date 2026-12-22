import { useMemo, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { Button, CheckRow, Sheet, Text, TextField } from '@/components/ui';
import { MagnifierIcon, PlusIcon } from '@/components/ui/icons';
import { useLanguage } from '@/i18n';
import { formatMinutesLong, totalTime } from '@/lib/format';
import { matchesRecipe, searchWords } from '@/lib/search';
import { shortSource } from '@/lib/source';
import { labelGap, spacing } from '@/theme';
import type { Recipe } from '@/types/recipe';

type Props = {
  /** The recipes that could go into the cookbook: those of its collection that aren't in it yet. */
  recipes: Recipe[];
  onAdd: (ids: string[]) => Promise<void> | void;
  /** Writing a new recipe instead (it goes into the cookbook once saved). */
  onNew: () => void;
  onClose: () => void;
};

// A search field helps once the list is longer than a screenful
const searchFrom = 6;

/** Adding recipes to a cookbook: pick from the ones that exist, or start a new one. */
export function AddRecipesSheet({ recipes, onAdd, onNew, onClose }: Props) {
  const { t } = useLanguage();
  const [ticked, setTicked] = useState<string[]>([]);
  const [query, setQuery] = useState('');
  // Saved on the device, which takes no noticeable time and syncs later, so the sheet shows no wait; this only
  // keeps a second press from doing it twice
  const pressed = useRef(false);
  const shown = useMemo(() => {
    const words = searchWords(query);
    return recipes.filter((recipe) => matchesRecipe(recipe, words, []));
  }, [recipes, query]);

  async function add() {
    if (pressed.current || !ticked.length) return;
    pressed.current = true;
    await onAdd(ticked);
  }

  return (
    <Sheet onClose={onClose} closeLabel={t('common.close')}>
      <Text variant="heading">{t('cookbooks.addRecipes')}</Text>
      <Button variant="secondary" icon={PlusIcon} label={t('cookbooks.newRecipe')} onPress={onNew} />
      {recipes.length >= searchFrom ? (
        <TextField
          accessibilityLabel={t('list.search')}
          placeholder={t('list.search')}
          icon={MagnifierIcon}
          value={query}
          onChangeText={setQuery}
          autoCapitalize="none"
          autoCorrect={false}
        />
      ) : null}
      <ScrollView style={styles.scroll}>
        {shown.map((recipe) => {
          const time = totalTime(recipe.prepTime, recipe.cookTime);
          return (
            <CheckRow
              key={recipe.id}
              label={recipe.title}
              hint={[time !== null ? formatMinutesLong(time, t) : null, shortSource(recipe.sourceNote)].filter(Boolean).join(' · ') || undefined}
              checked={ticked.includes(recipe.id)}
              done={false}
              onChange={(on) => setTicked((list) => (on ? [...list, recipe.id] : list.filter((id) => id !== recipe.id)))}
            />
          );
        })}
        {!shown.length ? (
          <View style={styles.none}>
            <Text variant="hint">{t('list.noMatch', { query: query.trim() })}</Text>
          </View>
        ) : null}
      </ScrollView>
      <Button
        label={ticked.length === 1 ? t('cookbooks.addOne') : ticked.length ? t('cookbooks.addCount', { count: ticked.length }) : t('cookbooks.addNone')}
        onPress={add}
        disabled={!ticked.length}
      />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  scroll: { flexGrow: 0 },
  none: { paddingVertical: labelGap + spacing.s },
});

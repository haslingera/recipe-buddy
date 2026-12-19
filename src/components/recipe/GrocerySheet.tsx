import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { Button, CheckRow, Divider, Sheet, Text } from '@/components/ui';
import { localeFor, useLanguage } from '@/i18n';
import { onList, recipeGroceries } from '@/lib/groceries';
import { groceryQuantity } from '@/lib/ingredient';
import { shownIngredientName } from '@/lib/ingredientName';
import { useUnitSystem } from '@/lib/unitPreference';
import { labelGap, spacing } from '@/theme';
import type { GroceryInput, GroceryItem, Recipe } from '@/types/recipe';

type Props = {
  recipe: Pick<Recipe, 'id' | 'title' | 'ingredients'>;
  /** The amounts are for this many times the recipe's servings, as the page shows them. */
  factor: number;
  /** The servings shown, for the line under the title; null when the recipe has none. */
  servings: number | null;
  /** What is on the list now: what is still to buy there starts unticked here. */
  onListNow: GroceryItem[];
  onAdd: (items: GroceryInput[]) => void;
  onClose: () => void;
};

/**
 * The recipe's ingredients to put on the grocery list, for the servings and in the units shown: all ticked but what is on the list
 * already, with "Select all" on top (a dash while only some are ticked) and "Add 6 items" at the bottom.
 */
export function GrocerySheet({ recipe, factor, servings, onListNow, onAdd, onClose }: Props) {
  const { t, language } = useLanguage();
  // In the units the recipe page shows (Settings), so what goes on the list is what the page said
  const unitSystem = useUnitSystem();
  const [lines] = useState(() => recipeGroceries(recipe, factor, unitSystem, localeFor(language)));
  const [ticked, setTicked] = useState(() => new Set(lines.filter((line) => !onList(line.name, onListNow)).map((line) => line.key)));
  const count = ticked.size;
  const all = count === lines.length;

  const toggle = (key: string, on: boolean) => {
    const next = new Set(ticked);
    if (on) next.add(key);
    else next.delete(key);
    setTicked(next);
  };

  return (
    <Sheet onClose={onClose} closeLabel={t('common.close')}>
      <View style={styles.title}>
        <Text variant="heading">{t('groceries.sheetTitle')}</Text>
        {servings ? <Text variant="hint">{t('groceries.sheetServings', { count: servings })}</Text> : null}
      </View>
      <View>
        <CheckRow
          label={t('groceries.selectAll')}
          checked={all}
          mixed={count > 0 && !all}
          done={false}
          onChange={() => setTicked(all ? new Set() : new Set(lines.map((line) => line.key)))}
        />
        <Divider tight />
      </View>
      <ScrollView style={styles.scroll}>
        {lines.map((line) => (
          <CheckRow
            key={line.key}
            value={groceryQuantity(line, language) || undefined}
            label={shownIngredientName(line.name, Boolean(groceryQuantity(line, language)))}
            hint={onList(line.name, onListNow) ? t('groceries.onList') : null}
            checked={ticked.has(line.key)}
            done={false}
            onChange={(on) => toggle(line.key, on)}
          />
        ))}
      </ScrollView>
      <Button
        label={count === 0 ? t('groceries.addNone') : count === 1 ? t('groceries.addOne') : t('groceries.addCount', { count })}
        disabled={count === 0}
        // Written into the list as the sheet shows them ("Salt", "2 tbsp olive oil"): the list shows names as written
        onPress={() =>
          onAdd(
            lines
              .filter((line) => ticked.has(line.key))
              .map(({ key, ...input }) => ({ ...input, name: shownIngredientName(input.name, Boolean(groceryQuantity(input, language))) })),
          )
        }
      />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  title: { gap: labelGap, marginBottom: spacing.xs },
  scroll: { flexGrow: 0 },
});

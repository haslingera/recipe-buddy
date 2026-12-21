import { Fragment } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { Button, CheckRow, Sheet, Stepper, Text } from '@/components/ui';
import { useLanguage, type Language } from '@/i18n';
import { formatPartQuantity, formatQuantity } from '@/lib/ingredient';
import { amountStep, mentions, startingAmount, type StepLinks } from '@/lib/stepIngredients';
import { labelGap, spacing } from '@/theme';
import type { Ingredient, StepIngredient } from '@/types/recipe';

type Props = {
  /** Which step, counted from 0. */
  stepIndex: number;
  text: string;
  ingredients: Ingredient[];
  /** The links of every step, to say what the others use and to start a shared ingredient at what is left. */
  allLinks: StepLinks;
  /** The language the units are written in: the recipe's, as its names are (`unitLanguageOf`). */
  unitLanguage: Language;
  onChange: (links: StepIngredient[]) => void;
  onClose: () => void;
};

/**
 * Picks what a step uses: every ingredient to tick, those its text mentions first. A ticked one gets a stepper for how
 * much of it the step takes (all of it to begin with, or what the other steps leave of it).
 */
export function StepIngredientsSheet({ stepIndex, text, ingredients, allLinks, unitLanguage, onChange, onClose }: Props) {
  const { t, language } = useLanguage();
  const links = allLinks[stepIndex] ?? [];
  const mentioned = ingredients.filter((item) => mentions(text, item));
  const others = ingredients.filter((item) => !mentions(text, item));

  // Kept in the order of the ingredient list, whatever order they were ticked in
  const save = (next: StepIngredient[]) =>
    onChange([...next].sort((a, b) => ingredients.findIndex((i) => i.id === a.ingredientId) - ingredients.findIndex((i) => i.id === b.ingredientId)));

  function toggle(ingredient: Ingredient, checked: boolean) {
    if (!checked) return save(links.filter((link) => link.ingredientId !== ingredient.id));
    const amount = startingAmount(allLinks, stepIndex, ingredient);
    save([...links, { ingredientId: ingredient.id, ...(amount !== undefined ? { amount } : {}) }]);
  }

  function setAmount(ingredient: Ingredient, amount: number) {
    const all = ingredient.amount !== null && amount >= ingredient.amount;
    save(links.map((link) => (link.ingredientId === ingredient.id ? { ingredientId: ingredient.id, ...(all ? {} : { amount }) } : link)));
  }

  const row = (ingredient: Ingredient) => {
    const link = links.find((item) => item.ingredientId === ingredient.id);
    const value = link ? (link.amount ?? ingredient.amount) : null;
    const total = ingredient.amount;
    const step = amountStep(ingredient);

    return (
      <CheckRow
        key={ingredient.id}
        size="small"
        // Ticked here means used in this step, not done
        done={false}
        value={formatQuantity(ingredient, language, unitLanguage)}
        label={ingredient.name}
        // An ingredient listed twice (sugar for the dough and for the glaze) says which one it is
        hint={ingredient.group && ingredients.some((other) => other.id !== ingredient.id && other.name.trim().toLowerCase() === ingredient.name.trim().toLowerCase()) ? ingredient.group : undefined}
        checked={Boolean(link)}
        onChange={(checked) => toggle(ingredient, checked)}
        trailing={
          link && total !== null && value !== null ? (
            <Stepper
                size="small"
                value={value}
                onChange={(next) => next !== null && setAmount(ingredient, next)}
                step={step}
                min={Math.min(step, total)}
                max={total}
                format={(amount) => formatPartQuantity('', amount, language)}
                label={t('form.stepIngredientsAmount', { name: ingredient.name })}
                decreaseLabel={t('form.stepIngredientsLess', { name: ingredient.name })}
                increaseLabel={t('form.stepIngredientsMore', { name: ingredient.name })}
            />
          ) : null
        }
      />
    );
  };

  return (
    <Sheet onClose={onClose} closeLabel={t('common.close')}>
      <View style={styles.titles}>
        <Text variant="heading">{t('form.stepIngredientsTitle', { number: stepIndex + 1 })}</Text>
        <Text variant="hint">{t('form.stepIngredientsHint')}</Text>
      </View>
      <ScrollView style={styles.list} contentContainerStyle={styles.listContent}>
        {mentioned.length && others.length ? (
          <>
            <Text variant="label" style={styles.group}>
              {t('form.stepIngredientsMentioned')}
            </Text>
            {mentioned.map(row)}
            <Text variant="label" style={[styles.group, styles.laterGroup]}>
              {t('form.stepIngredientsOthers')}
            </Text>
            {others.map(row)}
          </>
        ) : (
          <Fragment>{ingredients.map(row)}</Fragment>
        )}
      </ScrollView>
      <Button label={t('form.done')} onPress={onClose} />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  // Scrolls once the list is taller than the sheet may be; pulled out by the sheet's padding so a row's hover has room
  list: { flexGrow: 0, flexShrink: 1, marginHorizontal: -spacing.xl },
  listContent: { paddingHorizontal: spacing.xl, gap: spacing.xs },
  group: { marginBottom: spacing.xs },
  laterGroup: { marginTop: spacing.m },
  // Like a label and its field
  titles: { gap: labelGap },
});

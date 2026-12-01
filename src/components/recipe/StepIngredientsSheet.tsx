import { Fragment } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { Button, CheckRow, Sheet, Stepper, Text } from '@/components/ui';
import { useLanguage } from '@/i18n';
import { formatPartQuantity, formatQuantity } from '@/lib/ingredient';
import { amountStep, mentions, otherUses, startingAmount, type StepLinks } from '@/lib/stepIngredients';
import { unitLabel } from '@/lib/units';
import { spacing } from '@/theme';
import type { Ingredient, StepIngredient } from '@/types/recipe';

type Props = {
  /** Which step, counted from 0. */
  stepIndex: number;
  text: string;
  ingredients: Ingredient[];
  /** The links of every step, to say what the others use and to start a shared ingredient at what is left. */
  allLinks: StepLinks;
  onChange: (links: StepIngredient[]) => void;
  onClose: () => void;
};

/**
 * Picks what a step uses: every ingredient to tick, those its text mentions first. A ticked one gets a stepper for how
 * much of it the step takes (all of it to begin with, or what the other steps leave of it), and says once what the
 * other steps use of it.
 */
export function StepIngredientsSheet({ stepIndex, text, ingredients, allLinks, onChange, onClose }: Props) {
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
    const uses = link ? otherUses(allLinks, stepIndex, ingredient.id) : [];
    // Said once, on a ticked row, where the amount is set
    const hint = uses
      .map(({ step, amount }) =>
        amount === null ? t('form.stepIngredientsAllIn', { number: step }) : t('form.stepIngredientsPartIn', { amount: formatPartQuantity(ingredient.unit, amount, language), number: step }),
      )
      .join(', ');
    const value = link ? (link.amount ?? ingredient.amount) : null;
    const total = ingredient.amount;
    const step = amountStep(ingredient);
    const unit = unitLabel(ingredient.unit, language, value);

    return (
      <CheckRow
        key={ingredient.id}
        size="small"
        // Ticked here means used in this step, not done
        done={false}
        value={formatQuantity(ingredient, language)}
        label={ingredient.name}
        checked={Boolean(link)}
        onChange={(checked) => toggle(ingredient, checked)}
        hint={hint || null}
        trailing={
          link && total !== null && value !== null ? (
            <View style={styles.amount}>
              {unit ? <Text variant="hint">{unit}</Text> : null}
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
            </View>
          ) : null
        }
      />
    );
  };

  return (
    <Sheet onClose={onClose} closeLabel={t('common.close')}>
      <View>
        <Text variant="heading">{t('form.stepIngredientsTitle', { number: stepIndex + 1 })}</Text>
        <Text variant="hint">{t('form.stepIngredientsHint')}</Text>
      </View>
      <ScrollView style={styles.list} contentContainerStyle={styles.listContent}>
        {mentioned.length && others.length ? (
          <>
            <Text variant="eyebrow" style={styles.group}>
              {t('form.stepIngredientsMentioned')}
            </Text>
            {mentioned.map(row)}
            <Text variant="eyebrow" style={[styles.group, styles.laterGroup]}>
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
  amount: { flexDirection: 'row', alignItems: 'center', gap: spacing.s },
});

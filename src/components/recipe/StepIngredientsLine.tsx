import { Fragment } from 'react';

import { Highlight, Text, TextLink } from '@/components/ui';
import { useLanguage, type Language } from '@/i18n';
import { formatPartQuantity } from '@/lib/ingredient';
import { colors } from '@/theme';
import type { Ingredient, StepIngredient } from '@/types/recipe';

type Props = {
  ingredients: Ingredient[];
  links: StepIngredient[] | undefined;
  /** The language the units are written in: the recipe's, as its names are (`unitLanguageOf`). */
  unitLanguage: Language;
  /** Ingredients just linked by themselves, by id: their names light up for a moment. */
  fresh?: ReadonlySet<string>;
  onOpen: () => void;
};

/**
 * What a step uses, as one quiet line inside its field: "Uses" and the names only (their amounts are in the ingredient
 * list; an amount only where the step takes part of one, "1 tbsp olive oil"), then a link, "Edit". A step with none
 * shows only the link "Add ingredients".
 */
export function StepIngredientsLine({ ingredients, links, unitLanguage, fresh, onOpen }: Props) {
  const { t, language } = useLanguage();
  const names = (links ?? []).flatMap((link) => {
    const ingredient = ingredients.find((item) => item.id === link.ingredientId);
    if (!ingredient) return [];
    const part = link.amount != null && ingredient.amount !== null && link.amount < ingredient.amount;
    return [{ id: ingredient.id, name: part ? `${formatPartQuantity(ingredient.unit, link.amount!, language, 1, unitLanguage)} ${ingredient.name}` : ingredient.name }];
  });

  // Nothing used yet: only the way to add, no sentence about there being none
  if (!names.length) {
    return (
      <Text variant="hint">
        <TextLink label={t('form.stepIngredientsAdd')} onPress={onOpen} />
      </Text>
    );
  }
  return (
    <Text variant="hint">
      <Text variant="label" color={colors.muted}>{t('form.stepIngredientsUses')}</Text>{' '}
      {names.map(({ id, name }, index) => (
        <Fragment key={id}>
          {index ? ', ' : null}
          <Highlight play={Boolean(fresh?.has(id))}>{name}</Highlight>
        </Fragment>
      ))}
      {' · '}
      <TextLink label={t('form.stepIngredientsEdit')} onPress={onOpen} />
    </Text>
  );
}

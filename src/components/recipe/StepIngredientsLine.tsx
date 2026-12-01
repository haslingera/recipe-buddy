import { Fragment } from 'react';

import { Highlight, Text, TextLink } from '@/components/ui';
import { useLanguage } from '@/i18n';
import { formatPartQuantity } from '@/lib/ingredient';
import type { Ingredient, StepIngredient } from '@/types/recipe';

type Props = {
  ingredients: Ingredient[];
  links: StepIngredient[] | undefined;
  /** Ingredients just linked by themselves, by id: their names light up for a moment. */
  fresh?: ReadonlySet<string>;
  onOpen: () => void;
};

/**
 * What a step uses, as one quiet line inside its field: the names only (their amounts are in the ingredient list), an
 * amount only where the step takes part of one ("1 tbsp olive oil"), then the link to change them. A step with none
 * says "Add ingredients".
 */
export function StepIngredientsLine({ ingredients, links, fresh, onOpen }: Props) {
  const { t, language } = useLanguage();
  const names = (links ?? []).flatMap((link) => {
    const ingredient = ingredients.find((item) => item.id === link.ingredientId);
    if (!ingredient) return [];
    const part = link.amount != null && ingredient.amount !== null && link.amount < ingredient.amount;
    return [{ id: ingredient.id, name: part ? `${formatPartQuantity(ingredient.unit, link.amount!, language)} ${ingredient.name}` : ingredient.name }];
  });

  return (
    <Text variant="hint">
      {names.map(({ id, name }, index) => (
        <Fragment key={id}>
          {index ? ', ' : null}
          <Highlight play={Boolean(fresh?.has(id))}>{name}</Highlight>
        </Fragment>
      ))}
      {names.length ? ' · ' : null}
      <TextLink label={names.length ? t('form.stepIngredientsChange') : t('form.stepIngredientsAdd')} onPress={onOpen} />
    </Text>
  );
}

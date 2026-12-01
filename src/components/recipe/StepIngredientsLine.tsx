import { Text, TextLink } from '@/components/ui';
import { useLanguage } from '@/i18n';
import { formatPartQuantity } from '@/lib/ingredient';
import type { Ingredient, StepIngredient } from '@/types/recipe';

type Props = {
  ingredients: Ingredient[];
  links: StepIngredient[] | undefined;
  onOpen: () => void;
};

/**
 * What a step uses, as one quiet line inside its field: the names only (their amounts are in the ingredient list), an
 * amount only where the step takes part of one ("1 tbsp olive oil"), then the link to change them. A step with none
 * says "Add ingredients".
 */
export function StepIngredientsLine({ ingredients, links, onOpen }: Props) {
  const { t, language } = useLanguage();
  const names = (links ?? [])
    .map((link) => {
      const ingredient = ingredients.find((item) => item.id === link.ingredientId);
      if (!ingredient) return null;
      const part = link.amount != null && ingredient.amount !== null && link.amount < ingredient.amount;
      return part ? `${formatPartQuantity(ingredient.unit, link.amount!, language)} ${ingredient.name}` : ingredient.name;
    })
    .filter(Boolean);

  return (
    <Text variant="hint">
      {names.length ? `${names.join(', ')} · ` : null}
      <TextLink label={names.length ? t('form.stepIngredientsChange') : t('form.stepIngredientsAdd')} onPress={onOpen} />
    </Text>
  );
}

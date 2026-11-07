import { Card, Text } from '@/components/ui';
import { useLanguage } from '@/i18n';
import { formatMinutes, totalTime } from '@/lib/format';
import type { Recipe } from '@/types/recipe';

type Props = {
  recipe: Pick<Recipe, 'title' | 'prepTime' | 'cookTime' | 'sourceNote'>;
  onPress: () => void;
};

/** A recipe in the overview: title, total time and source. */
export function RecipeCard({ recipe, onPress }: Props) {
  const { t } = useLanguage();
  const time = totalTime(recipe.prepTime, recipe.cookTime);
  const meta = [time !== null ? formatMinutes(time, t) : null, recipe.sourceNote].filter(Boolean).join(' · ');

  return (
    <Card onPress={onPress} accessibilityRole="link">
      <Text variant="cardTitle">{recipe.title}</Text>
      {meta ? <Text variant="hint">{meta}</Text> : null}
    </Card>
  );
}

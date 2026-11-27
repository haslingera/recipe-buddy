import { Card, Photo, Text } from '@/components/ui';
import { usePhotoUri } from '@/db/usePhotoUri';
import { useLanguage } from '@/i18n';
import { formatMinutes, totalTime } from '@/lib/format';
import { photoAspectRatio, spacing, textStyles } from '@/theme';
import type { Recipe } from '@/types/recipe';

type Props = {
  recipe: Pick<Recipe, 'title' | 'prepTime' | 'cookTime' | 'sourceNote'> & Partial<Pick<Recipe, 'imagePath'>>;
  onPress: () => void;
};

/** Roughly how tall the card is at a given width, for laying cards out before they are drawn. */
export function estimateRecipeCardHeight(recipe: Props['recipe'], width: number): number {
  const photo = recipe.imagePath ? width / photoAspectRatio : 0;
  const meta = totalTime(recipe.prepTime, recipe.cookTime) !== null || recipe.sourceNote ? textStyles.hint.lineHeight + spacing.xs : 0;
  // The card's padding above and below, and one line of title
  return photo + 2 * 18 + textStyles.cardTitle.lineHeight + meta;
}

/** A recipe in the overview: its photo (if it has one), title, total time and source. */
export function RecipeCard({ recipe, onPress }: Props) {
  const { t } = useLanguage();
  const photo = usePhotoUri(recipe.imagePath ?? null);
  const time = totalTime(recipe.prepTime, recipe.cookTime);
  const meta = [time !== null ? formatMinutes(time, t) : null, recipe.sourceNote].filter(Boolean).join(' · ');

  return (
    <Card
      onPress={onPress}
      accessibilityRole="link"
      media={recipe.imagePath ? <Photo source={photo} label={t('detail.photoAlt', { title: recipe.title })} /> : undefined}
    >
      <Text variant="cardTitle">{recipe.title}</Text>
      {meta ? <Text variant="hint">{meta}</Text> : null}
    </Card>
  );
}

import { Card, Photo, Text } from '@/components/ui';
import { usePhotoUri } from '@/db/usePhotoUri';
import { useLanguage } from '@/i18n';
import { formatMinutes, totalTime } from '@/lib/format';
import type { Recipe } from '@/types/recipe';

type Props = {
  recipe: Pick<Recipe, 'title' | 'prepTime' | 'cookTime' | 'sourceNote'> & Partial<Pick<Recipe, 'imagePath'>>;
  onPress: () => void;
};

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

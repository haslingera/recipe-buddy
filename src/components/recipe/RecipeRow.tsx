import { MediaRow, Photo } from '@/components/ui';
import { usePhotoUri } from '@/db/usePhotoUri';
import { useLanguage } from '@/i18n';
import { formatMinutes, totalTime } from '@/lib/format';
import type { Recipe } from '@/types/recipe';

type Props = {
  recipe: Pick<Recipe, 'title' | 'prepTime' | 'cookTime' | 'sourceNote'> & Partial<Pick<Recipe, 'imagePath'>>;
  /** The collection it is in, where the list shows more than one (All recipes). */
  place?: string;
  onPress: () => void;
};

/** A recipe in the overview: its title, total time and source (or its collection), after its photo. */
export function RecipeRow({ recipe, place, onPress }: Props) {
  const { t } = useLanguage();
  const photo = usePhotoUri(recipe.imagePath ?? null);
  const time = totalTime(recipe.prepTime, recipe.cookTime);
  const meta = [time !== null ? formatMinutes(time, t) : null, place ?? recipe.sourceNote].filter(Boolean).join(' · ');

  return (
    <MediaRow
      title={recipe.title}
      description={meta}
      media={recipe.imagePath ? <Photo fill source={photo} label={t('detail.photoAlt', { title: recipe.title })} /> : undefined}
      onPress={onPress}
    />
  );
}

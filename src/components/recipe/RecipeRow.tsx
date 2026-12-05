import { MediaRow, Photo, StarRating } from '@/components/ui';
import { usePhotoUri } from '@/db/usePhotoUri';
import { useLanguage } from '@/i18n';
import { shortSource } from '@/lib/source';
import { formatMinutes, totalTime } from '@/lib/format';
import type { Recipe } from '@/types/recipe';

type Props = {
  recipe: Pick<Recipe, 'title' | 'prepTime' | 'cookTime' | 'sourceNote'> & Partial<Pick<Recipe, 'imagePath' | 'rating'>>;
  /** The collection it is in, where the list shows more than one (All recipes). */
  place?: string;
  /** Who added it, in a collection shared with others. */
  addedBy?: string | null;
  onPress: () => void;
};

/** A recipe in the overview: its title, total time and source (or its collection, and who added it), after its photo. */
export function RecipeRow({ recipe, place, addedBy, onPress }: Props) {
  const { t } = useLanguage();
  const photo = usePhotoUri(recipe.imagePath ?? null);
  const time = totalTime(recipe.prepTime, recipe.cookTime);
  // In a shared collection who added it says more than where it came from
  const by = addedBy ? t('list.addedBy', { name: addedBy }) : null;
  const meta = [time !== null ? formatMinutes(time, t) : null, place, by ?? (place ? null : shortSource(recipe.sourceNote))]
    .filter(Boolean)
    .join(' · ');

  return (
    <MediaRow
      title={recipe.title}
      description={meta}
      descriptionEnd={recipe.rating ? <StarRating value={recipe.rating} label={t('detail.ratingShown', { count: recipe.rating })} /> : undefined}
      media={recipe.imagePath ? <Photo fill source={photo} label={t('detail.photoAlt', { title: recipe.title })} /> : undefined}
      onPress={onPress}
    />
  );
}

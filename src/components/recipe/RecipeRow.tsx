import { useMemo, type ReactNode } from 'react';

import { FilledMark, MediaRow, Photo, StarRating } from '@/components/ui';
import { DishDrawing } from '@/components/ui/dishDrawings';
import { usePhotoUri } from '@/db/usePhotoUri';
import { useLanguage } from '@/i18n';
import { dishKind } from '@/lib/dishDrawing';
import { shortSource } from '@/lib/source';
import { formatMinutes, totalTime } from '@/lib/format';
import type { Recipe } from '@/types/recipe';

type Props = {
  recipe: Pick<Recipe, 'title' | 'prepTime' | 'cookTime' | 'sourceNote'> & Partial<Pick<Recipe, 'imagePath' | 'rating' | 'tags'>>;
  /** The collection it is in, where the list shows more than one (All recipes). */
  place?: string;
  /** Who added it, in a collection shared with others. */
  addedBy?: string | null;
  /** Added by the account itself, in a collection shared with others. */
  addedByYou?: boolean;
  /** Saved from the browser extension without the review form, and not opened since. In place of its rating. */
  unchecked?: boolean;
  onPress: () => void;
  /** Its "⋯" menu at the end of the row, shown on hover with a mouse. */
  menu?: ReactNode;
  /** While the list is selecting: whether it is selected (see `MediaRow selected`). */
  selected?: boolean;
  /** A long press on touch, to start selecting. */
  onLongPress?: () => void;
  /** A photo to show in place of the recipe's stored one, e.g. the catalog's sample dish. */
  photo?: string | number;
};

/**
 * A recipe in the overview: its title, total time, source (or its collection) and who added it, after its photo; without
 * one, after a quiet drawing of the dish (docs/mocks/dish-drawings.html).
 */
export function RecipeRow({ recipe, place, addedBy, addedByYou = false, unchecked = false, onPress, menu, selected, onLongPress, photo: givenPhoto }: Props) {
  const { t } = useLanguage();
  const storedPhoto = usePhotoUri(givenPhoto === undefined ? (recipe.imagePath ?? null) : null);
  const photo = givenPhoto ?? storedPhoto;
  const time = totalTime(recipe.prepTime, recipe.cookTime);
  const kind = useMemo(() => dishKind(recipe.title, recipe.tags), [recipe.title, recipe.tags]);
  // The source, and in a shared collection who added it, so what is what is easy to tell apart
  const source = shortSource(recipe.sourceNote);
  const by = addedBy ? t('list.addedBy', { name: addedBy }) : addedByYou ? t('list.addedByYou') : null;
  const meta = [time !== null ? formatMinutes(time, t) : null, place, source && !place ? t('list.source', { source }) : null, by]
    .filter(Boolean)
    .join(' · ');

  return (
    <MediaRow
      title={recipe.title}
      description={meta}
      descriptionEnd={unchecked ? <FilledMark label={t('list.unchecked')} /> : recipe.rating ? <StarRating value={recipe.rating} label={t('detail.ratingShown', { count: recipe.rating })} /> : undefined}
      media={
        recipe.imagePath || givenPhoto !== undefined ? (
          <Photo fill source={photo} label={t('detail.photoAlt', { title: recipe.title })} />
        ) : (
          <DishDrawing kind={kind} size={28} line={1.9} tone="reduced" />
        )
      }
      onPress={onPress}
      onLongPress={onLongPress}
      trailing={menu}
      revealTrailing
      selected={selected}
    />
  );
}

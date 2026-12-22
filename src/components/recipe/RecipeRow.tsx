import type { ReactNode } from 'react';

import { FilledMark, MediaRow, Photo, StarRating } from '@/components/ui';
import { DishDrawing } from '@/components/ui/dishDrawings';
import { usePhotoUri } from '@/db/usePhotoUri';
import { useLanguage } from '@/i18n';
import { dishKind } from '@/lib/dishDrawing';
import { shortSource } from '@/lib/source';
import { formatMinutesLong, totalTime } from '@/lib/format';
import { useKnobs } from '@/lib/knobs';
import type { Recipe } from '@/types/recipe';

import sampleDish from '../../../assets/samples/dish.jpg';

type Props = {
  recipe: Pick<Recipe, 'title' | 'prepTime' | 'cookTime' | 'sourceNote'> & Partial<Pick<Recipe, 'imagePath' | 'rating' | 'tags'>>;
  /** The collection it is in, where the list shows more than one (All recipes). */
  place?: string;
  /** Saved from the browser extension without the review form, and not opened since. In place of its rating and details. */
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
 * A recipe in the overview: its title, then its total time and source (or its collection), after its photo with its
 * rating in the corner; without a photo, after a quiet drawing of the dish (docs/mocks/dish-drawings.html). A recipe with
 * neither says so, so every title sits at the same height. Approved in docs/mocks/calmer-recipe-rows.html.
 */
export function RecipeRow(props: Props) {
  const { t } = useLanguage();
  const {
    recipe,
    place,
    unchecked = false,
    onPress,
    menu,
    selected,
    onLongPress,
    photo: givenPhoto,
  } = withKnobs(props, useKnobs('recipeRow'), t);
  const storedPhoto = usePhotoUri(givenPhoto === undefined ? (recipe.imagePath ?? null) : null);
  const photo = givenPhoto ?? storedPhoto;
  const time = totalTime(recipe.prepTime, recipe.cookTime);
  // The React Compiler keeps it between renders (the row's props come through its knobs, which useMemo can't follow)
  const kind = dishKind(recipe.title, recipe.tags);
  const source = shortSource(recipe.sourceNote);
  const meta = [time !== null ? formatMinutesLong(time, t) : null, place, source && !place ? t('list.source', { source }) : null]
    .filter(Boolean)
    .join(' · ');

  return (
    <MediaRow
      title={recipe.title}
      description={unchecked ? undefined : meta || t('list.noDetails')}
      descriptionEnd={unchecked ? <FilledMark label={t('list.unchecked')} /> : undefined}
      mediaBadge={
        recipe.rating && !unchecked ? (
          <StarRating value={recipe.rating} label={t('detail.ratingShown', { count: recipe.rating })} />
        ) : undefined
      }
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

/**
 * The row as its knobs (src/lib/knobs.ts) switch it: each detail shown (with a made-up value where the recipe has none) or
 * hidden, and the title long. Unchanged where nothing is switched.
 */
function withKnobs(props: Props, knobs: Readonly<Record<string, string | undefined>>, t: ReturnType<typeof useLanguage>['t']): Props {
  if (!Object.keys(knobs).length) return props;
  const recipe = { ...props.recipe };
  let { photo, unchecked } = props;
  const pick = (key: string) => knobs[key];
  if (pick('photo') === 'show' && !recipe.imagePath && photo === undefined) photo = sampleDish;
  if (pick('photo') === 'hide') {
    recipe.imagePath = null;
    photo = undefined;
  }
  if (pick('time') === 'show' && totalTime(recipe.prepTime, recipe.cookTime) === null) recipe.cookTime = 35;
  if (pick('time') === 'long') [recipe.prepTime, recipe.cookTime] = [45, 120];
  if (pick('time') === 'hide') recipe.prepTime = recipe.cookTime = null;
  if (pick('source') === 'show' && !recipe.sourceNote) recipe.sourceNote = t('catalog.sampleSource');
  if (pick('source') === 'hide') recipe.sourceNote = null;
  if (pick('rating') === 'show' && !recipe.rating) recipe.rating = 4;
  if (pick('rating') === 'hide') recipe.rating = null;
  if (pick('unchecked')) unchecked = pick('unchecked') === 'show';
  if (pick('title') === 'long') recipe.title = t('catalog.longTitle');
  return { ...props, recipe, photo, unchecked };
}

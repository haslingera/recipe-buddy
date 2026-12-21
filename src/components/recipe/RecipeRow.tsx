import type { ReactNode } from 'react';

import { FilledMark, MediaRow, Photo, StarRating } from '@/components/ui';
import { DishDrawing } from '@/components/ui/dishDrawings';
import { usePhotoUri } from '@/db/usePhotoUri';
import { useLanguage } from '@/i18n';
import { dishKind } from '@/lib/dishDrawing';
import { shortSource } from '@/lib/source';
import { formatMinutes, totalTime } from '@/lib/format';
import { useKnobs } from '@/lib/knobs';
import type { Recipe } from '@/types/recipe';

import sampleDish from '../../../assets/samples/dish.jpg';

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
export function RecipeRow(props: Props) {
  const { t } = useLanguage();
  const {
    recipe,
    place,
    addedBy,
    addedByYou = false,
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

/**
 * The row as its knobs (src/lib/knobs.ts) switch it: each detail shown (with a made-up value where the recipe has none) or
 * hidden, and the title long. Unchanged where nothing is switched.
 */
function withKnobs(props: Props, knobs: Readonly<Record<string, string | undefined>>, t: ReturnType<typeof useLanguage>['t']): Props {
  if (!Object.keys(knobs).length) return props;
  const recipe = { ...props.recipe };
  let { photo, addedBy, addedByYou, unchecked } = props;
  const pick = (key: string) => knobs[key];
  if (pick('photo') === 'show' && !recipe.imagePath && photo === undefined) photo = sampleDish;
  if (pick('photo') === 'hide') {
    recipe.imagePath = null;
    photo = undefined;
  }
  if (pick('time') === 'show' && totalTime(recipe.prepTime, recipe.cookTime) === null) recipe.cookTime = 35;
  if (pick('time') === 'hide') recipe.prepTime = recipe.cookTime = null;
  if (pick('source') === 'show' && !recipe.sourceNote) recipe.sourceNote = t('catalog.sampleSource');
  if (pick('source') === 'hide') recipe.sourceNote = null;
  if (pick('rating') === 'show' && !recipe.rating) recipe.rating = 4;
  if (pick('rating') === 'hide') recipe.rating = null;
  if (pick('addedBy') === 'show' && !addedBy && !addedByYou) addedBy = 'Lena';
  if (pick('addedBy') === 'hide') {
    addedBy = null;
    addedByYou = false;
  }
  if (pick('unchecked')) unchecked = pick('unchecked') === 'show';
  if (pick('title') === 'long') recipe.title = t('catalog.longTitle');
  return { ...props, recipe, photo, addedBy, addedByYou, unchecked };
}

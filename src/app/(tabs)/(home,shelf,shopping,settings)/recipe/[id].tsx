import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';

import { RecipeView } from '@/components/recipe/RecipeView';
import { useRecipeActions } from '@/components/recipe/useRecipeActions';
import { useTagSheet } from '@/components/recipe/useTagSheet';
import { usePageTrail } from '@/components/navigation/pageTrail';
import { EmptyState, Menu, type MenuAction, Screen, useCompact } from '@/components/ui';
import { FireIcon, RestartIcon } from '@/components/ui/icons';
import { EmptyPlateDrawing } from '@/components/ui/drawings';
import { lastRead, useRecipeRepository } from '@/db';
import { usePhotoUri } from '@/db/usePhotoUri';
import { useLanguage } from '@/i18n';
import { atlasScene } from '@/lib/atlas/frame';
import { addedByName, canEdit, homeCollection, useCollections } from '@/lib/collections';
import { cookbooksOf, useCookbooks } from '@/lib/cookbooks';
import { hasProgress, startOver, useCookingProgress } from '@/lib/cookingProgress';
import { useTimers } from '@/lib/timers';
import { useGroceries } from '@/lib/useGroceries';
import { shownNutrition } from '@/lib/nutrition/nutrition';
import { useNutrition } from '@/lib/useNutrition';
import { useShownRecipe } from '@/lib/useTranslations';
import type { Recipe } from '@/types/recipe';

export default function RecipeDetailScreen() {
  const compact = useCompact();
  const { id } = useLocalSearchParams<{ id: string }>();
  const repository = useRecipeRepository();
  const { t, language } = useLanguage();
  // Drawn at once from the recipe as the list just read it, then read again (so opening it shows no bare page)
  const [recipe, setRecipe] = useState<Recipe | null | undefined>(() => lastRead(id));
  const { collections, userId } = useCollections();
  const { all: allCookbooks } = useCookbooks();
  const groceries = useGroceries();
  // Asked in a sheet of the app: the browser's own dialog doesn't always show on iOS Safari
  const actions = useRecipeActions({
    onDeleted: () => {
      if (router.canGoBack()) router.back();
      else router.replace('/');
    },
  });

  const load = useCallback(() => {
    repository.get(id).then(setRecipe);
  }, [repository, id]);

  useFocusEffect(load);
  useEffect(() => repository.subscribe(load, 'recipes'), [repository, load]);
  // The screen atlas can open it with a sheet open (see src/lib/atlas/frame.web.ts)
  const { openForAtlas } = actions;
  useEffect(() => {
    if (recipe) openForAtlas(recipe);
  }, [recipe, openForAtlas]);
  const photo = usePhotoUri(recipe?.imagePath ?? null);
  // In the app's language: what is missing of it is translated the first time it is opened so
  const { shown, state: shownState } = useShownRecipe(recipe);
  // The atlas shows a recipe being translated, and one translated, as if it was written in the other language
  const [atlasTranslation] = useState<'translating' | 'translated' | null>(() => (atlasScene('translating') ? 'translating' : atlasScene('translated') ? 'translated' : null));
  const translationState = atlasTranslation ?? shownState;
  // What is in it, worked out from the recipe as written (its lines' stamps), and said under the ingredients
  // Only where the person may change the recipe: storing it is a change, which in a collection they may only view
  // would come back as a copy of their own. A recipe in a collection not known yet waits for it
  const workedOn = recipe?.collectionId ? collections?.find((collection) => collection.id === recipe.collectionId) : null;
  const nutritionWorking = useNutrition(recipe && (!recipe.collectionId || (workedOn && canEdit(workedOn))) ? recipe : null);
  // The atlas shows the made-up recipe as if its nutrition were still being worked out
  const [atlasNutritionWorking] = useState(() => atlasScene('nutritionWorking'));
  const nutrition = recipe && !atlasNutritionWorking ? shownNutrition(recipe) : null;
  // Each ingredient's calories, from the menu: only while the page is open, like cooking mode
  const [perIngredient, setPerIngredient] = useState(() => atlasScene('nutritionPerIngredient'));

  // The person's own notes and rating are saved straight from this page, without the form
  async function saveMine(mine: { notes: string | null } | { rating: number | null }) {
    if (!recipe) return;
    const { id: _id, collectionId: _collection, addedBy: _addedBy, cookbookIds: _cookbooks, createdAt: _created, updatedAt: _updated, ...input } = recipe;
    await repository.update(recipe.id, { ...input, ...mine });
  }

  // The ticks, servings and cooking mode as this device keeps them for the recipe as written, and its timers, so its
  // menu can offer to start over
  const version = recipe ? JSON.stringify({ ...recipe, notes: null, rating: null, cookbookIds: null, updatedAt: null, language: null, translations: null, nutrition: null }) : '';
  const [progress] = useCookingProgress(recipe?.id ?? null, version);
  const timers = useTimers();
  // The way back, on the line at the page's top; the page is named by the recipe's title in what is opened above it
  const trail = usePageTrail((shown ?? recipe)?.title ?? null);
  // The screen atlas can open it scrolled, the recipe's name in the line
  const [atlasScrolled] = useState(() => atlasScene('scrolled'));
  // Holding one of its tags changes it on every recipe of the recipe's set (the atlas holds the first)
  const tagSheet = useTagSheet({ kept: true, of: recipe ?? undefined, initial: atlasScene('heldTag') ? { tag: language === 'de' ? 'vegetarisch' : 'vegetarian' } : undefined });

  // While it loads, and once it is gone, the way back is there all the same
  if (recipe === undefined) return <Screen floating="bar" header={{ steps: trail }} />;
  if (recipe === null)
    return (
      <Screen floating="bar" header={{ steps: trail }}>
        <EmptyState drawing={EmptyPlateDrawing} title={t('detail.missing')} />
      </Screen>
    );

  // In a collection the account may only view, the recipe is read only
  const home = homeCollection(collections);
  const inside = collections?.find((collection) => collection.id === (recipe.collectionId ?? home?.id)) ?? null;
  const editable = !inside || canEdit(inside);
  // Its cookbooks are those of the collection it is in
  const place = (collectionId: string | null) => collectionId ?? home?.id ?? null;
  const cookbooks = (allCookbooks ?? []).filter((cookbook) => place(cookbook.collectionId) === place(recipe.collectionId));
  const inCookbooks = cookbooksOf(recipe, cookbooks);

  const started = hasProgress(progress) || timers.some((timer) => timer.recipeId === recipe.id);
  // First, in a group of their own, what changes the page in front of you; then the recipe's own menu
  const menuActions: MenuAction[] = [
    // While it means something: someone mid-recipe wants it at hand
    ...(started ? [{ label: t('cook.startOver'), icon: RestartIcon, group: 'page', onPress: () => startOver(recipe.id) }] : []),
    // Only an estimate has values per line
    ...(nutrition?.source === 'estimate'
      ? [{
          label: perIngredient ? t('nutrition.hidePerIngredient') : t('nutrition.showPerIngredient'),
          icon: FireIcon,
          group: 'page',
          onPress: () => setPerIngredient((shown) => !shown),
        }]
      : []),
    ...actions.rowActions(recipe),
  ];
  // Small on the back-to line, like everything there; the default size beside the large title
  const pageMenu = (startOpen?: boolean, size?: 'small') =>
    menuActions.length ? <Menu label={t('detail.more')} closeLabel={t('common.close')} actions={menuActions} startOpen={startOpen} size={size} /> : null;
  // The one in sight when the page opens is the one the atlas opens (`recipe.menu`); from 640px the back-to line has a
  // second one that only shows once the page has scrolled
  const menu = pageMenu(atlasScene('menu'), compact ? 'small' : undefined);

  return (
    <>
      <RecipeView
        recipe={shown ?? recipe}
        photo={photo}
        translation={
          atlasTranslation
            ? { state: atlasTranslation, from: language === 'de' ? 'en' : 'de' }
            : translationState !== 'own' && recipe.language
              ? { state: translationState, from: recipe.language }
              : null
        }
        // The ticks and servings belong to the recipe as written, so a translation arriving keeps them
        version={version}
        progressKey={recipe.id}
        nutrition={{ shown: nutrition, working: nutritionWorking || atlasNutritionWorking, perIngredient }}
        mine={{ editable, onSave: saveMine }}
        // On a phone at the back-to line's end; from 640px beside the title, and on the line once the title is under it
        titleAction={compact ? undefined : menu}
        header={{ steps: trail, trailing: compact ? menu : undefined, joinedMenu: compact ? undefined : pageMenu(false, 'small'), startScrolled: atlasScrolled }}
        tabBar
        groceries={{ items: groceries.items ?? [], onAdd: groceries.add }}
        addedBy={addedByName(recipe, collections, userId)}
        cookbooks={inCookbooks.map((cookbook) => ({
          id: cookbook.id,
          name: cookbook.name,
          onPress: () => router.push(`/cookbook/${cookbook.id}`),
        }))}
        onHoldTag={tagSheet.editable ? tagSheet.open : undefined}
        otherToast={tagSheet.toast}
      />
      {actions.sheets}
      {tagSheet.sheet}
    </>
  );
}

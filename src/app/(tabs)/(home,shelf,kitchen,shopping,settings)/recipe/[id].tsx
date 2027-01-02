import { router, useFocusEffect, useIsFocused, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { AlarmSheet } from '@/components/recipe/AlarmSheet';
import { RecipeView } from '@/components/recipe/RecipeView';
import { knobbedNutrition, knobbedRecipe } from '@/components/recipe/recipeKnobs';
import { type RecipeSheet, useRecipeActions } from '@/components/recipe/useRecipeActions';
import { useTagSheet } from '@/components/recipe/useTagSheet';
import { useOpenCookbook } from '@/components/navigation/openCookbook';
import { usePageTrail } from '@/components/navigation/pageTrail';
import { EmptyState, Menu, type MenuAction, Screen, SheetPresence, useCompact } from '@/components/ui';
import { useTabsHeld } from '@/components/ui/tabsFollow';
import { FireIcon, RestartIcon } from '@/components/ui/icons';
import { EmptyPlateDrawing } from '@/components/ui/drawings';
import { lastRead, useRecipeRepository } from '@/db';
import { usePhotoUri } from '@/db/usePhotoUri';
import { useLanguage } from '@/i18n';
import { useKnobs, useOnKnob } from '@/lib/knobs';
import { addedByName, canEdit, homeCollection, useCollections } from '@/lib/collections';
import { cookbooksOf, useCookbooks } from '@/lib/cookbooks';
import { startOver, useStarted } from '@/lib/cookingProgress';
import { useAlarmQuestion } from '@/lib/timerAlerts';
import { useGroceries } from '@/lib/useGroceries';
import { dietHints } from '@/lib/diet/diet';
import { sampledPreferences } from '@/lib/atlas/foodPreferences';
import { useFoodPreferences } from '@/lib/foodPreferences';
import { shownNutrition } from '@/lib/nutrition/nutrition';
import { useNutrition } from '@/lib/useNutrition';
import { markChecked } from '@/lib/uncheckedRecipes';
import { useShownRecipe } from '@/lib/useTranslations';
import type { Recipe } from '@/types/recipe';

import sampleDish from '../../../../../assets/samples/dish.jpg';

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
  const openCookbook = useOpenCookbook();
  // Asked in a sheet of the app: the browser's own dialog doesn't always show on iOS Safari
  const actions = useRecipeActions({
    onDeleted: () => {
      if (router.canGoBack()) router.back();
      else router.replace('/');
    },
  });

  // The latest read, for whoever has to know when the page has it
  const reading = useRef<Promise<void> | null>(null);
  const load = useCallback(() => {
    reading.current = repository.get(id).then(setRecipe);
  }, [repository, id]);

  useFocusEffect(load);
  // Opened: the list no longer says "Not checked yet"
  useEffect(() => markChecked(id), [id]);
  useEffect(() => repository.subscribe(load, 'recipes'), [repository, load]);
  // What the page is switched to from the dev panel or the screen atlas (src/lib/knobs.ts); all real elsewhere
  const knobs = useKnobs('recipe');
  useTabsHeld(knobs.tabs);
  const { openSheet } = actions;
  useEffect(() => {
    if (recipe && knobs.sheet && knobs.sheet !== 'groceries' && knobs.sheet !== 'alarms') openSheet(knobs.sheet as RecipeSheet, recipe);
  }, [recipe, knobs.sheet, openSheet]);
  // With the first timer on Android: may timers ring on time? Only over the page in front
  const alarms = useAlarmQuestion();
  const inFront = useIsFocused();
  const [knobAlarms, setKnobAlarms] = useState(false);
  useOnKnob(knobs.sheet, (value) => setKnobAlarms(value === 'alarms'));
  const answerAlarms = (allow: boolean) => {
    if (knobAlarms) setKnobAlarms(false);
    else alarms.answer(allow);
  };
  const storedPhoto = usePhotoUri(recipe?.imagePath ?? null);
  const photo = knobs.photo === 'photo' && !recipe?.imagePath ? sampleDish : storedPhoto;
  // In the app's language: what is missing of it is translated the first time it is opened so
  const { shown: shownTranslated, state: shownState } = useShownRecipe(recipe);
  // As the knobs switch it: only what is shown, never what is saved or translated
  const shown = useMemo(() => (shownTranslated ? knobbedRecipe(shownTranslated, knobs, t) : shownTranslated), [shownTranslated, knobs, t]);
  // Switched to being translated, or translated, as if it was written in the other language
  const knobTranslation = (knobs.translation as 'translating' | 'translated' | undefined) ?? null;
  const translationState = knobTranslation ?? shownState;
  // What is in it, worked out from the recipe as written (its lines' stamps), and said under the ingredients
  // Only where the person may change the recipe: storing it is a change, which in a collection they may only view
  // would come back as a copy of their own. A recipe in a collection not known yet waits for it
  const workedOn = recipe?.collectionId ? collections?.find((collection) => collection.id === recipe.collectionId) : null;
  const { working: nutritionWorking, diet } = useNutrition(recipe && (!recipe.collectionId || workedOn) ? recipe : null, !workedOn || canEdit(workedOn));
  // Where an ingredient may not fit what the person eats, going by the recipe as written, like the nutrition
  const ownPreferences = useFoodPreferences();
  const preferences = sampledPreferences(knobs.diet, language) ?? ownPreferences;
  const hints = useMemo(() => (recipe ? dietHints(recipe, diet ?? recipe.nutrition?.diet, preferences, language, t) : undefined), [recipe, diet, preferences, language, t]);
  const knobNutrition = shown ? knobbedNutrition(shown, knobs) : undefined;
  const nutrition = knobNutrition ? knobNutrition.shown : recipe ? shownNutrition(recipe) : null;
  // Each ingredient's calories, from the menu: only while the page is open, like cooking mode
  const [perIngredient, setPerIngredient] = useState(false);
  useOnKnob(knobs.nutrition, (value) => setPerIngredient(value === 'perIngredient'));

  // The person's own notes and rating are saved straight from this page, without the form
  async function saveMine(mine: { notes: string | null } | { rating: number | null }) {
    if (!recipe) return;
    await repository.setMine(recipe.id, mine);
    // Saving told this page to read the recipe again: done once it shows what was saved
    await reading.current;
  }

  // The ticks, servings and cooking mode as this device keeps them for the recipe as written, and its timers, so its
  // menu can offer to start over
  const version = useMemo(
    () => (recipe ? JSON.stringify({ ...recipe, notes: null, rating: null, cookbookIds: null, updatedAt: null, language: null, translations: null, nutrition: null }) : ''),
    [recipe],
  );
  const started = useStarted(recipe?.id ?? null, version);
  // The way back, on the line at the page's top; the page is named by the recipe's title in what is opened above it
  const trail = usePageTrail((shown ?? recipe)?.title ?? null);
  // Holding one of its tags changes it on every recipe of the recipe's set (the `tag` knob holds the first)
  const tagSheet = useTagSheet({ kept: true, of: recipe ?? undefined, knobs: { sheet: knobs.tag }, knobTag: language === 'de' ? 'vegetarisch' : 'vegetarian' });

  // While it loads, and once it is gone, the way back is there all the same
  if (recipe === undefined) return <Screen floating="bar" header={{ steps: trail }} />;
  if (recipe === null || knobs.page === 'gone')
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
    menuActions.length ? <Menu key={knobs.menu ?? 'real'} label={t('detail.more')} closeLabel={t('common.close')} actions={menuActions} startOpen={startOpen} size={size} /> : null;
  // The one in sight when the page opens is the one the `menu` knob opens (a new one, as a menu opens itself only as it mounts); from 640px the back-to line has a
  // second one that only shows once the page has scrolled
  const menu = pageMenu(knobs.menu === 'open', compact ? 'small' : undefined);

  return (
    <>
      <RecipeView
        recipe={shown ?? recipe}
        photo={photo}
        translation={
          knobTranslation
            ? { state: knobTranslation, from: language === 'de' ? 'en' : 'de' }
            : translationState !== 'own' && recipe.language
              ? { state: translationState, from: recipe.language }
              : null
        }
        // The ticks and servings belong to the recipe as written, so a translation arriving keeps them
        version={version}
        progressKey={recipe.id}
        nutrition={{ shown: nutrition, working: knobNutrition ? knobNutrition.working : nutritionWorking, perIngredient }}
        dietHints={hints}
        knobs={knobs}
        mine={{ editable, onSave: saveMine }}
        // On a phone at the back-to line's end; from 640px beside the title, and on the line once the title is under it
        titleAction={compact ? undefined : menu}
        header={{ steps: trail, trailing: compact ? menu : undefined, joinedMenu: compact ? undefined : pageMenu(false, 'small'), startScrolled: knobs.scroll === 'scrolled' }}
        tabBar
        groceries={{ items: groceries.items ?? [], onAdd: groceries.add }}
        addedBy={addedByName(recipe, collections, userId)}
        cookbooks={inCookbooks.map((cookbook) => ({
          id: cookbook.id,
          name: cookbook.name,
          onPress: () => openCookbook(cookbook.id),
        }))}
        onHoldTag={tagSheet.editable ? tagSheet.open : undefined}
        otherToast={tagSheet.toast}
      />
      {actions.sheets}
      {tagSheet.sheet}
      {/* Asked once, by the timers' own state */}
      {/* eslint-disable-next-line no-restricted-syntax */}
      <SheetPresence>
        {knobAlarms || (alarms.asking && inFront) ? <AlarmSheet onAllow={() => answerAlarms(true)} onClose={() => answerAlarms(false)} /> : null}
      </SheetPresence>
    </>
  );
}

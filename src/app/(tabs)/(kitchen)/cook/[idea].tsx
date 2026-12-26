import { router, useFocusEffect, useIsFocused, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';

import { usePageTrail } from '@/components/navigation/pageTrail';
import { RecipeView } from '@/components/recipe/RecipeView';
import { Button, EmptyState, haptics, Notice, Screen } from '@/components/ui';
import { EmptyPlateDrawing, SpillDrawing } from '@/components/ui/drawings';
import { ChefHatFaceIcon, DownloadSimpleIcon } from '@/components/ui/icons';
import { useRecipeRepository } from '@/db';
import { useLanguage } from '@/i18n';
import { atlasIdea } from '@/lib/atlas/justCook';
import { spaceName, useCollections } from '@/lib/collections';
import { showDevTools } from '@/lib/devTools';
import { dietHints } from '@/lib/diet/diet';
import { useFoodPreferences } from '@/lib/foodPreferences';
import { ideaRecipeId } from '@/lib/justCook/chat';
import { changeIdea, openedIdea } from '@/lib/justCook/session';
import { keepIdeaNutrition, useIdeaRecipe, useSavedIdeas } from '@/lib/justCook/useIdeaRecipe';
import { useKnobs } from '@/lib/knobs';
import { shownNutrition } from '@/lib/nutrition/nutrition';
import { useGroceries } from '@/lib/useGroceries';
import { useNutrition } from '@/lib/useNutrition';
import type { Recipe, RecipeInput } from '@/types/recipe';

/**
 * An idea of Just cook as a recipe: read and cooked like any other, with a note on top saying it is RecipeBuddy's and a
 * button to save it. Its name and time are there at once, the rest while it is being written.
 */
export default function IdeaPage() {
  const { idea: id } = useLocalSearchParams<{ idea: string }>();
  const { t, language } = useLanguage();
  const repository = useRecipeRepository();
  const groceries = useGroceries();
  const { newRecipeCollection } = useCollections();
  const preferences = useFoodPreferences();
  const focused = useIsFocused();
  // Made up for the screen atlas, and never kept (src/lib/knobs.ts)
  const knobs = useKnobs('cookRecipe');
  const made = showDevTools && id.startsWith('atlas-') ? atlasIdea(id, language, knobs.state) : null;
  const real = useIdeaRecipe(id, focused && !made, language, preferences);
  useSavedIdeas();
  // Going back from here shows the ideas again, also once this one is saved
  useFocusEffect(openedIdea);
  const { idea, problem, busy, retry } = made ? { ...made, busy: false, retry: () => {} } : real;
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const trail = usePageTrail(idea?.title ?? null);

  const written = idea?.recipe ?? null;
  const recipe = useMemo(
    () =>
      idea
        ? asRecipe(written ?? { ...unwritten, title: idea.title, description: idea.note }, ideaRecipeId(idea.id))
        : null,
    [idea, written],
  );
  const { working, diet } = useNutrition(written && !made ? recipe : null, true, (nutrition) => keepIdeaNutrition(id, nutrition));
  const hints = useMemo(
    () => (written && recipe ? dietHints(recipe, diet ?? recipe.nutrition?.diet, preferences, language, t) : undefined),
    [written, recipe, diet, preferences, language, t],
  );
  // What is in it is worked out while one cooks: that clears no ticks
  const version = useMemo(() => JSON.stringify({ ...written, nutrition: null }), [written]);

  if (!idea || !recipe)
    return (
      <Screen floating="bar" header={{ steps: trail }}>
        <EmptyState drawing={EmptyPlateDrawing} title={t('justCook.recipe.gone')} text={t('justCook.recipe.goneText')} />
      </Screen>
    );
  if (problem && !written)
    return (
      <Screen floating="bar" header={{ steps: trail }}>
        {problem === 'limit' ? (
          <EmptyState drawing={SpillDrawing} title={t('justCook.recipe.limit')} text={t('justCook.recipe.limitText')} />
        ) : (
          <EmptyState
            drawing={SpillDrawing}
            title={problem === 'offline' ? t('common.offlineTitle') : t('send.loadFailedTitle')}
            text={problem === 'offline' || problem === 'busy' ? t(`justCook.recipe.${problem}`) : t('common.loadFailedText')}
            action={{ label: t('common.tryAgain'), onPress: retry, busy }}
          />
        )}
      </Screen>
    );

  async function save() {
    if (!written || saving || made) return;
    setSaving(true);
    setFailed(false);
    try {
      const savedId = await repository.create({ ...written, sourceNote: 'RecipeBuddy' }, newRecipeCollection?.id ?? null);
      changeIdea(id, { savedId });
      haptics.success();
    } catch {
      setFailed(true);
    }
    setSaving(false);
  }

  const { savedId } = idea;
  const where = newRecipeCollection ? spaceName(newRecipeCollection, t) : null;
  return (
    <RecipeView
      header={{ steps: trail }}
      tabBar
      recipe={recipe}
      photo={null}
      drawing={idea.kind}
      minutes={idea.minutes}
      writing={written ? undefined : t('justCook.recipe.writing')}
      progressKey={written ? recipe.id : undefined}
      version={version}
      nutrition={{ shown: written ? shownNutrition(recipe) : null, working }}
      dietHints={hints}
      knobs={{ sheet: groceries.items ? knobs.sheet : undefined }}
      // An idea is no recipe the list could lead to until it is saved
      groceries={
        written
          ? {
              items: groceries.items ?? [],
              only: idea.buy,
              onAdd: (items) => groceries.add(items.map((item) => ({ ...item, recipeId: savedId ?? null }))),
            }
          : undefined
      }
      top={
        <Notice
          icon={ChefHatFaceIcon}
          filled
          title={t('justCook.recipe.from')}
          text={failed ? t('form.saveFailed') : !written ? t('justCook.recipe.writing') : savedId ? (where ? t('send.savedIn', { collection: where }) : t('justCook.recipe.saved')) : t('justCook.recipe.untried')}
          action={
            savedId ? (
              <Button size="small" variant="secondary" label={t('send.open')} onPress={() => router.push(`/recipe/${savedId}`)} />
            ) : (
              <Button size="small" icon={DownloadSimpleIcon} label={t('send.save')} busy={saving} disabled={!written} onPress={save} />
            )
          }
        />
      }
    />
  );
}

const unwritten: RecipeInput = {
  title: '',
  description: null,
  servings: null,
  prepTime: null,
  cookTime: null,
  ingredients: [],
  steps: [],
  imagePath: null,
  sourceNote: null,
  sourceUrl: null,
  tags: [],
  notes: null,
  rating: null,
  language: null,
  translations: {},
  nutrition: null,
};

const asRecipe = (input: RecipeInput, id: string): Recipe => ({ ...input, id, collectionId: null, addedBy: null, cookbookIds: [], createdAt: '', updatedAt: '' });

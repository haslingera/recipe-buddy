import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';

import { RecipeForm } from '@/components/recipe/RecipeForm';
import { useRecipeRepository } from '@/db';
import { useLanguage } from '@/i18n';
import { translatedState, shownIn } from '@/lib/translation';
import type { Recipe } from '@/types/recipe';

export default function EditRecipeScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const repository = useRecipeRepository();
  const { t, language } = useLanguage();
  const [recipe, setRecipe] = useState<Recipe | null>(null);

  useEffect(() => {
    repository.get(id).then(setRecipe);
  }, [repository, id]);

  if (!recipe) return null;

  // A recipe read in its translation is edited in it too, and the version edited becomes the recipe as written: the
  // language it was written in before gets its translation anew when it is needed. Until all of it is translated, the
  // recipe is edited as written
  const translated = translatedState(recipe, language) === 'full';
  const initial = translated ? { ...shownIn(recipe, language), language, translations: {} } : recipe;

  return (
    <RecipeForm
      heading={t('form.editTitle')}
      initial={initial}
      submitLabel={t('form.saveChanges')}
      onSubmit={async (input) => {
        await repository.update(id, input);
        router.back();
      }}
    />
  );
}

import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';

import { RecipeForm } from '@/components/recipe/RecipeForm';
import { useRecipeRepository } from '@/db';
import { useLanguage } from '@/i18n';
import { editedInTranslation, translatedState, shownIn } from '@/lib/translation';
import { markChecked } from '@/lib/uncheckedRecipes';
import type { Recipe } from '@/types/recipe';

export default function EditRecipeScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const repository = useRecipeRepository();
  const { t, language } = useLanguage();
  const [recipe, setRecipe] = useState<Recipe | null>(null);

  useEffect(() => {
    repository.get(id).then(setRecipe);
  }, [repository, id]);

  // Its form shows all of it, so it counts as looked at
  useEffect(() => markChecked(id), [id]);

  if (!recipe) return null;

  // A recipe read in its translation is edited in it too. What the edit left as it was keeps its words in the language
  // the recipe was written in, so only what changed is translated again (`editedInTranslation`). Until all of it is
  // translated, the recipe is edited as written
  const translated = translatedState(recipe, language) === 'full';
  const initial = translated ? { ...shownIn(recipe, language), language, translations: {} } : recipe;

  return (
    <RecipeForm
      heading={t('form.editTitle')}
      initial={initial}
      submitLabel={t('form.saveChanges')}
      onSubmit={async (input) => {
        await repository.update(id, translated ? editedInTranslation(recipe, language, input) : input);
        router.back();
      }}
    />
  );
}

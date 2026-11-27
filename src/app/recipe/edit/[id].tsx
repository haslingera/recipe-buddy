import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';

import { RecipeForm } from '@/components/recipe/RecipeForm';
import { useRecipeRepository } from '@/db';
import { useLanguage } from '@/i18n';
import type { Recipe } from '@/types/recipe';

export default function EditRecipeScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const repository = useRecipeRepository();
  const { t } = useLanguage();
  const [recipe, setRecipe] = useState<Recipe | null>(null);

  useEffect(() => {
    repository.get(id).then(setRecipe);
  }, [repository, id]);

  if (!recipe) return null;

  return (
    <RecipeForm
      heading={t('form.editTitle')}
      initial={recipe}
      submitLabel={t('form.saveChanges')}
      onSubmit={async (input) => {
        await repository.update(id, input);
        router.back();
      }}
    />
  );
}

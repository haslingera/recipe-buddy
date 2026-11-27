import { router } from 'expo-router';

import { RecipeForm } from '@/components/recipe/RecipeForm';
import { useRecipeRepository } from '@/db';
import { useLanguage } from '@/i18n';

export default function NewRecipeScreen() {
  const repository = useRecipeRepository();
  const { t } = useLanguage();

  return (
    <RecipeForm
      heading={t('form.newTitle')}
      submitLabel={t('form.save')}
      onSubmit={async (input) => {
        const id = await repository.create(input);
        router.replace(`/recipe/${id}`);
      }}
    />
  );
}

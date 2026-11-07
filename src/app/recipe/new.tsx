import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';

import { RecipeForm } from '@/components/RecipeForm';
import { createRecipe } from '@/db/recipes';
import { useLanguage } from '@/i18n';

export default function NewRecipeScreen() {
  const db = useSQLiteContext();
  const { t } = useLanguage();

  return (
    <RecipeForm
      submitLabel={t('form.save')}
      onSubmit={async (input) => {
        const id = await createRecipe(db, input);
        router.replace(`/recipe/${id}`);
      }}
    />
  );
}

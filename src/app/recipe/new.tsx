import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';

import { RecipeForm } from '@/components/RecipeForm';
import { createRecipe } from '@/db/recipes';

export default function NewRecipeScreen() {
  const db = useSQLiteContext();

  return (
    <RecipeForm
      submitLabel="Rezept speichern"
      onSubmit={async (input) => {
        const id = await createRecipe(db, input);
        router.replace(`/recipe/${id}`);
      }}
    />
  );
}

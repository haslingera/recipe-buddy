import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';

import { RecipeForm } from '@/components/RecipeForm';
import { getRecipe, updateRecipe } from '@/db/recipes';
import type { Recipe } from '@/types/recipe';

export default function EditRecipeScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const db = useSQLiteContext();
  const [recipe, setRecipe] = useState<Recipe | null>(null);

  useEffect(() => {
    getRecipe(db, id).then(setRecipe);
  }, [db, id]);

  if (!recipe) return null;

  return (
    <RecipeForm
      initial={recipe}
      submitLabel="Änderungen speichern"
      onSubmit={async (input) => {
        await updateRecipe(db, id, input);
        router.back();
      }}
    />
  );
}

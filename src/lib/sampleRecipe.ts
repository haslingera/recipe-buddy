import * as Crypto from 'expo-crypto';

import type { Language } from '@/i18n';
import type { RecipeInput } from '@/types/recipe';

// A recipe to look at the layout with (Settings › Development). It is data, not interface text, so it lives here
// in both languages instead of in the translations.

type Sample = {
  title: string;
  description: string;
  source: string;
  /** [amount, unit key or text, name] */
  ingredients: [number | null, string, string][];
  /** `uses`: indices into the ingredients; `part` is how much of one of them this step takes. */
  steps: { text: string; uses: number[]; part?: Record<number, number> }[];
};

const samples: Record<Language, Sample> = {
  en: {
    title: 'Shakshuka with feta',
    description: 'Eggs poached in a spiced tomato and pepper sauce, served straight from the pan.',
    source: 'Sample recipe',
    ingredients: [
      [2, 'tbsp', 'olive oil'],
      [1, '', 'onion'],
      [2, '', 'red peppers'],
      [3, 'clove', 'garlic'],
      [1, 'tsp', 'smoked paprika'],
      [1, 'tsp', 'cumin'],
      [2, 'can', 'chopped tomatoes'],
      [4, '', 'eggs'],
      [150, 'g', 'feta'],
      [1, 'bunch', 'parsley'],
      [null, '', 'salt, to taste'],
    ],
    steps: [
      { text: 'Heat half of the oil in a wide pan and soften the onion and the peppers for about eight minutes.', uses: [0, 1, 2], part: { 0: 1 } },
      { text: 'Add the garlic, paprika and cumin and stir for one minute until fragrant.', uses: [3, 4, 5] },
      { text: 'Pour in the tomatoes, season with salt and simmer for fifteen minutes until thick.\nTaste and adjust the seasoning.', uses: [6, 10] },
      { text: 'Make four small wells in the sauce and crack an egg into each. Cover and cook for five to six minutes, until the whites are just set.', uses: [7] },
      { text: 'Crumble the feta over the top, drizzle with the rest of the oil and scatter with chopped parsley. Serve straight from the pan.', uses: [0, 8, 9], part: { 0: 1 } },
    ],
  },
  de: {
    title: 'Shakshuka mit Feta',
    description: 'Eier in würziger Tomaten-Paprika-Sauce, direkt aus der Pfanne serviert.',
    source: 'Beispielrezept',
    ingredients: [
      [2, 'tbsp', 'Olivenöl'],
      [1, '', 'Zwiebel'],
      [2, '', 'rote Paprika'],
      [3, 'clove', 'Knoblauchzehen'],
      [1, 'tsp', 'geräuchertes Paprikapulver'],
      [1, 'tsp', 'Kreuzkümmel'],
      [2, 'can', 'gehackte Tomaten'],
      [4, '', 'Eier'],
      [150, 'g', 'Feta'],
      [1, 'bunch', 'Petersilie'],
      [null, '', 'Salz nach Geschmack'],
    ],
    steps: [
      { text: 'Die Hälfte des Öls in einer breiten Pfanne erhitzen und Zwiebel und Paprika etwa acht Minuten weich dünsten.', uses: [0, 1, 2], part: { 0: 1 } },
      { text: 'Knoblauch, Paprikapulver und Kreuzkümmel dazugeben und eine Minute rühren, bis es duftet.', uses: [3, 4, 5] },
      { text: 'Die Tomaten dazugießen, salzen und fünfzehn Minuten sämig einkochen.\nAbschmecken und nachwürzen.', uses: [6, 10] },
      { text: 'Vier kleine Mulden in die Sauce drücken und je ein Ei hineinschlagen. Zugedeckt fünf bis sechs Minuten garen, bis das Eiweiß gerade gestockt ist.', uses: [7] },
      { text: 'Feta darüber bröseln, mit dem restlichen Öl beträufeln und mit gehackter Petersilie bestreuen. Direkt aus der Pfanne servieren.', uses: [0, 8, 9], part: { 0: 1 } },
    ],
  },
};

/** A complete recipe with ingredients, steps and links between them, in the given language. */
export function sampleRecipe(language: Language): RecipeInput {
  const sample = samples[language];
  const ingredients = sample.ingredients.map(([amount, unit, name]) => ({ id: Crypto.randomUUID(), amount, unit, name }));

  return {
    title: sample.title,
    description: sample.description,
    servings: 4,
    prepTime: 10,
    cookTime: 25,
    ingredients,
    steps: sample.steps.map((step) => ({
      text: step.text,
      ingredients: step.uses.map((index) => ({
        ingredientId: ingredients[index].id,
        ...(step.part?.[index] !== undefined ? { amount: step.part[index] } : {}),
      })),
    })),
    imagePath: null,
    sourceNote: sample.source,
    sourceUrl: null,
    tags: [],
  };
}

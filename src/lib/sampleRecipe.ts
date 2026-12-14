import * as Crypto from 'expo-crypto';

import type { Language } from '@/i18n';
import type { RecipeInput } from '@/types/recipe';

// Recipes to look at the layout with (Settings › Development): one without a photo, one with (see samplePhoto). They
// are data, not interface text, so they live here in both languages instead of in the translations.

export type SampleKind = 'shakshuka' | 'curry';

type Sample = {
  title: string;
  description: string;
  source: string;
  servings: number;
  prepTime: number;
  cookTime: number;
  /** [amount, unit key or text, name] */
  ingredients: [number | null, string, string][];
  /** `uses`: indices into the ingredients; `part` is how much of one of them this step takes. */
  steps: { text: string; uses: number[]; part?: Record<number, number> }[];
};

const shakshuka: Record<Language, Sample> = {
  en: {
    title: 'Shakshuka with feta',
    description: 'Eggs poached in a spiced tomato and pepper sauce, served straight from the pan.',
    source: 'Sample recipe',
    servings: 4,
    prepTime: 10,
    cookTime: 25,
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
    servings: 4,
    prepTime: 10,
    cookTime: 25,
    ingredients: [
      [2, 'tbsp', 'Olivenöl'],
      [1, '', 'Zwiebel'],
      [2, '', 'rote Paprika'],
      [3, 'clove', 'Knoblauch'],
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

const curry: Record<Language, Sample> = {
  en: {
    title: 'Golden butter bean curry',
    description: 'Creamy spiced butter beans with charred broccoli, quick pickled onion and crispy shallots.',
    source: 'Sample recipe',
    servings: 2,
    prepTime: 15,
    cookTime: 30,
    ingredients: [
      [2, 'tbsp', 'olive oil'],
      [1, '', 'onion, sliced'],
      [2, 'clove', 'garlic'],
      [2, 'tsp', 'curry powder'],
      [2, 'can', 'butter beans'],
      [400, 'ml', 'coconut milk'],
      [200, 'g', 'tenderstem broccoli'],
      [1, '', 'red onion, quickly pickled'],
      [null, '', 'yoghurt and crispy shallots, to serve'],
    ],
    steps: [
      { text: 'Soften the sliced onion in half of the oil, then stir in the garlic and curry powder for a minute.', uses: [0, 1, 2, 3], part: { 0: 1 } },
      { text: 'Add the butter beans and coconut milk and simmer for twenty minutes until thick and creamy.', uses: [4, 5] },
      { text: 'Meanwhile, toss the broccoli with the rest of the oil and grill until charred at the edges.', uses: [0, 6], part: { 0: 1 } },
      { text: 'Spoon the curry into bowls and top with yoghurt, broccoli, pickled onion and crispy shallots.', uses: [7, 8] },
    ],
  },
  de: {
    title: 'Goldenes Riesenbohnen-Curry',
    description: 'Cremig gewürzte weiße Riesenbohnen mit Röstbrokkoli, schnell eingelegter Zwiebel und knusprigen Schalotten.',
    source: 'Beispielrezept',
    servings: 2,
    prepTime: 15,
    cookTime: 30,
    ingredients: [
      [2, 'tbsp', 'Olivenöl'],
      [1, '', 'Zwiebel, in Streifen'],
      [2, 'clove', 'Knoblauch'],
      [2, 'tsp', 'Currypulver'],
      [2, 'can', 'weiße Riesenbohnen'],
      [400, 'ml', 'Kokosmilch'],
      [200, 'g', 'Stangenbrokkoli'],
      [1, '', 'rote Zwiebel, schnell eingelegt'],
      [null, '', 'Joghurt und Röstschalotten zum Servieren'],
    ],
    steps: [
      { text: 'Die Zwiebelstreifen in der Hälfte des Öls weich dünsten, dann Knoblauch und Currypulver eine Minute mitrühren.', uses: [0, 1, 2, 3], part: { 0: 1 } },
      { text: 'Bohnen und Kokosmilch dazugeben und zwanzig Minuten sämig einköcheln.', uses: [4, 5] },
      { text: 'Inzwischen den Brokkoli im restlichen Öl wenden und grillen, bis die Ränder Farbe bekommen.', uses: [0, 6], part: { 0: 1 } },
      { text: 'Das Curry in Schalen füllen und mit Joghurt, Brokkoli, eingelegter Zwiebel und Röstschalotten anrichten.', uses: [7, 8] },
    ],
  },
};

const samples: Record<SampleKind, Record<Language, Sample>> = { shakshuka, curry };

/** A complete recipe with ingredients, steps and links between them, in the given language, without a photo. */
export function sampleRecipe(language: Language, kind: SampleKind = 'shakshuka'): RecipeInput {
  const sample = samples[kind][language];
  const ingredients = sample.ingredients.map(([amount, unit, name]) => ({ id: Crypto.randomUUID(), amount, unit, name }));

  return {
    title: sample.title,
    description: sample.description,
    servings: sample.servings,
    prepTime: sample.prepTime,
    cookTime: sample.cookTime,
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
    language,
    translations: {},
    nutrition: null,
    tags: [],
    notes: null,
    rating: null,
  };
}

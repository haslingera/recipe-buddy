// Recipes for the screenshots, in the shape of src/types/recipe.ts. Fixed ids and dates keep the pages identical
// from run to run.

const at = '2026-01-01T12:00:00.000Z';

function recipe(id, fields, ingredients, steps) {
  return {
    id,
    description: null,
    servings: null,
    prepTime: null,
    cookTime: null,
    imagePath: null,
    sourceNote: null,
    sourceUrl: null,
    tags: [],
    notes: null,
    rating: null,
    createdAt: at,
    updatedAt: at,
    ...fields,
    ingredients: ingredients.map(([amount, unit, name], index) => ({ id: `${id}-i${index}`, amount, unit, name })),
    // A step is its text, or [text, links]: a link is [index of the ingredient, part of it] (no part: all of it)
    steps: steps.map((step) =>
      typeof step === 'string'
        ? { text: step }
        : { text: step[0], ingredients: step[1].map(([index, amount]) => ({ ingredientId: `${id}-i${index}`, ...(amount != null ? { amount } : {}) })) },
    ),
  };
}

export const FULL_ID = 'gallery-full';

// Cover photos, as files in assets/samples. The capture script stores them in the database under these ids.
export const photos = [
  { id: 'gallery-dish', file: 'dish.jpg' },
  { id: 'gallery-lamb', file: 'lamb.jpg' },
];

export const recipes = [
  recipe(
    FULL_ID,
    {
      title: 'Shakshuka with feta',
      description: 'Eggs poached in a spiced tomato and pepper sauce, served straight from the pan.',
      servings: 4,
      prepTime: 10,
      cookTime: 25,
      sourceNote: 'Sample recipe',
      imagePath: 'gallery-dish',
      tags: ['vegetarian', 'brunch', 'one pan'],
      rating: 4,
      notes: 'Made it with half the feta and it was plenty. Add the eggs a minute later so the yolks stay runny.\n\nNext time: a pinch of cumin.',
      updatedAt: '2026-01-03T12:00:00.000Z',
    },
    [
      [2, 'tbsp', 'olive oil'],
      [1, '', 'onion'],
      [2, '', 'red peppers'],
      [3, 'clove', 'garlic'],
      [1, 'tsp', 'smoked paprika'],
      [2, 'can', 'chopped tomatoes'],
      [4, '', 'eggs'],
      [150, 'g', 'feta'],
      [null, '', 'salt, to taste'],
    ],
    [
      ['Heat half of the oil in a wide pan and soften the onion and the peppers for about eight minutes.', [[0, 1], [1], [2]]],
      ['Add the garlic and paprika and stir for one minute until fragrant.', [[3], [4]]],
      ['Pour in the tomatoes, season with salt and simmer for fifteen minutes until thick.', [[5], [8]]],
      ['Make four small wells in the sauce and crack an egg into each. Cover and cook for five to six minutes.', [[6]]],
      ['Drizzle with the rest of the oil, crumble the feta over the top and serve straight from the pan.', [[0, 1], [7]]],
    ],
  ),
  recipe(
    'gallery-simple',
    { title: 'Buttered toast', tags: ['quick', 'vegetarian'], updatedAt: '2026-01-02T12:00:00.000Z' },
    [
      [2, 'slice', 'bread'],
      [null, '', 'butter'],
    ],
    ['Toast the bread and butter it while it is hot.'],
  ),
  recipe(
    'gallery-long',
    {
      title: 'Slow-braised lamb shoulder with preserved lemon, green olives and a very long name that has to wrap',
      tags: ['sunday', 'slow cooking'],
      description: 'A long, lazy Sunday dish. '.repeat(8).trim(),
      servings: 6,
      prepTime: 30,
      cookTime: 240,
      sourceNote: 'Grandma, handwritten card',
      rating: 5,
      imagePath: 'gallery-lamb',
    },
    [
      [1.5, 'kg', 'lamb shoulder'],
      [2, '', 'preserved lemons'],
      [100, 'g', 'green olives'],
    ],
    ['Season the lamb and brown it all over.', 'Add everything else, cover and braise at 150 °C for four hours.'],
  ),
];

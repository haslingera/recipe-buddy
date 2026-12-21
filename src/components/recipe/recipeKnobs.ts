// The recipe page's knobs (src/lib/knobs.ts, defined with the screen in src/lib/atlas/screens.ts) that change what the
// recipe holds: the page draws the changed recipe through its usual code, so it looks as a real recipe like it would.
import type { useLanguage } from '@/i18n';
import type { ShownNutrition } from '@/lib/nutrition/nutrition';
import type { NutritionValues, Recipe } from '@/types/recipe';

type Translate = ReturnType<typeof useLanguage>['t'];
type Knobs = Readonly<Record<string, string | undefined>>;

/** Where a photo knob gives the page one it hasn't: the made-up path, which the page swaps for the sample dish. */
export const knobPhotoPath = 'knob-sample-photo';

/** The recipe as the knobs switch it; the same recipe where none of them is switched. */
export function knobbedRecipe(recipe: Recipe, knobs: Knobs, t: Translate): Recipe {
  const knob = (key: string) => knobs[key];
  const changed = { ...recipe };
  const photo = knob('photo');
  if (photo === 'none') changed.imagePath = null;
  if (photo === 'photo' && !recipe.imagePath) changed.imagePath = knobPhotoPath;
  if (knob('title') === 'long') changed.title = t('knobs.sample.title');
  const description = knob('description');
  if (description === 'none') changed.description = null;
  if (description === 'long') changed.description = t('knobs.sample.description');
  const rating = knob('rating');
  if (rating === 'none') changed.rating = null;
  if (rating === 'rated') changed.rating = recipe.rating ?? 4;
  const notes = knob('notes');
  if (notes === 'none') changed.notes = null;
  if (notes === 'long') changed.notes = t('knobs.sample.notes');
  const ingredients = knob('ingredients');
  if (ingredients === 'none') changed.ingredients = [];
  // Three times over, each copy with ids of its own (the steps still point at the first)
  if (ingredients === 'many') changed.ingredients = [0, 1, 2].flatMap((round) => recipe.ingredients.map((each) => ({ ...each, id: round ? `${each.id}~${round}` : each.id })));
  const steps = knob('steps');
  if (steps === 'none') changed.steps = [];
  if (steps === 'many') changed.steps = [...recipe.steps, ...recipe.steps, ...recipe.steps];
  return changed;
}

const perServingSample: NutritionValues = { kcal: 540, protein: 18, carbs: 52, fat: 28 };

/**
 * The nutrition as the knob switches it, or undefined while it is real. An estimate is made up line by line from the
 * recipe as shown, so it fits whatever the other knobs did to the ingredients.
 */
export function knobbedNutrition(recipe: Recipe, knobs: Knobs): { shown: ShownNutrition | null; working: boolean; perIngredient: boolean } | undefined {
  const value = knobs.nutrition;
  if (value === undefined) return undefined;
  if (value === 'none') return { shown: null, working: false, perIngredient: false };
  if (value === 'working') return { shown: null, working: true, perIngredient: false };
  if (value === 'page') return { shown: { source: 'page', perServing: perServingSample }, working: false, perIngredient: false };
  const lines = recipe.ingredients.filter((each) => each.amount !== null);
  if (!lines.length) return { shown: null, working: false, perIngredient: false };
  const byIngredient: Record<string, NutritionValues | null> = {};
  const total: NutritionValues = { kcal: 0, protein: 0, carbs: 0, fat: 0 };
  recipe.ingredients.forEach((each, index) => {
    const values = each.amount === null ? null : { kcal: 40 + ((index * 97) % 400), protein: index % 9, carbs: (index * 7) % 30, fat: (index * 5) % 20 };
    byIngredient[each.id] = values;
    if (values) (Object.keys(total) as (keyof NutritionValues)[]).forEach((key) => (total[key] += values[key]));
  });
  const servings = recipe.servings && recipe.servings > 0 ? recipe.servings : null;
  const perServing = servings ? { kcal: total.kcal / servings, protein: total.protein / servings, carbs: total.carbs / servings, fat: total.fat / servings } : null;
  const mostlyFrom = [...lines].sort((a, b) => (byIngredient[b.id]?.kcal ?? 0) - (byIngredient[a.id]?.kcal ?? 0)).slice(0, 2).map((each) => each.id);
  return {
    shown: { source: 'estimate', perServing, total, byIngredient, mostlyFrom, leftOut: [] },
    working: false,
    perIngredient: value === 'perIngredient',
  };
}

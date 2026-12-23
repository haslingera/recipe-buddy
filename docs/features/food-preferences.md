# Food preferences and the hints on recipes

What someone eats, set once (Settings › Food preferences), and a quiet hint after an ingredient that may not fit: "40 g butter (not dairy-free, try olive oil)". A friendly reminder, never a warning card: people know their recipes and what they eat. Approved mock: `docs/mocks/food-preferences.html`.

## The page (`/food-preferences`)

- **Diet**: everything, fish but no meat, vegetarian, vegan. **Always without**: gluten, dairy, nuts, eggs, fish, soy, any number of them. **You don't like**: free text as chips (`TagField`), at most 50.
- Everything is optional and counts at once; there is no save button. The row in Settings says what is set (`preferencesLine`).
- The line at the end says to check recipes and packets oneself with an allergy. The app never says that something is safe.

## Whose they are

Theirs alone. They are kept on the device (`foodPreferences` in localStorage, `src/lib/foodPreferences.ts`) and, with an account, in the table `food_preferences` (`supabase/migrations/20261223120000_food_preferences.sql`), which only the account itself can read and only `save_food_preferences` writes, the newer change winning. `syncFoodPreferences` runs with every sync and after a change. If it fails (also where the table isn't there yet) that is only noted: recipes still sync, and the next sync tries again. Signing out leaves them on the device, like the recipes; but signing in to another account clears them first (`startFoodPreferences`), so nobody's preferences are handed on to someone else. After the account is deleted they stay on the device and go with the next one. The people someone cooks with never see them, and each sees hints for their own.

## The hints

`src/lib/diet/diet.ts` (pure, tested) puts two things together on the device:

- **What an ingredient contains** (`IngredientDiet`): meat, fish, dairy, eggs, gluten, nuts, soy, or other animal products such as honey (`animal`); what only may be in it, depending on the product (`maybe`); up to four substitutes, each with what it contains itself; and whether the dish works without it. The same for everyone.
- **What the person eats.**

| When | What it says |
| --- | --- |
| A substitute fits everything set | (not vegan, try oat milk) |
| None does, but the dish works without it | (not nut-free, fine without) |
| None does | (not vegetarian) |
| It depends on the product | (may not be vegan, check the label) |
| Nothing known yet, offline, over the limit, or it fits | nothing |

One reason only: what surely doesn't fit before what may not, and what is always left out before the diet. A substitute is never one of the things the person doesn't like; those give no hints themselves. A swapped or left-out ingredient (`docs/features/substitutes.md`) has no hint. Shared ingredient lists, the grocery list and the saved recipe don't change.

It is `CheckRow aside`: muted, in the regular weight, right after the label. Hints known when the page opens are just there. The first time, they fade in and a line they add opens its room; going, they fade and it closes (`motion.base`; at once with reduced motion). With a swap they change at once along with the ingredient's name.

## Asking

With the nutrition (`useNutrition`, `POST /nutrition`, its `diet` part; `src/lib/recipeImport/diet.ts`), and only for someone who has a diet or something they always leave out. The request has the recipe's title and the ingredients' names, never what the person eats: the answer covers every preference, so changing them asks nothing anew. The two questions go to the model side by side, so one failing leaves the other's answer.

The answer is stored in the recipe's nutrition (`nutrition.diet`, by ingredient, with a stamp of its name) and syncs with it, so it is asked once; after an edit only for renamed ingredients. For a recipe the person may only view it is kept while the app runs. A recipe someone sent (`/sent/[token]`) shows no hints.

## Screen atlas

`foodPreferences.empty` and `.set`, `settings.diet`, `recipe.dietHint` (one) and `recipe.dietHintsMany` (the most a recipe gets). The `diet` knob shows made-up preferences (`src/lib/atlas/foodPreferences.ts`), which are never kept.

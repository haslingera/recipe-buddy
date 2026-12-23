# Nutrition

What is in a recipe, said in one quiet sentence that closes its ingredient list, as a printed cookbook's footnote would:

> Per serving about 310 kcal, with 16 g protein, 17 g carbs and 20 g fat. Most of it comes from the eggs and the feta. Estimated from the ingredients.

RecipeBuddy is not a diet app, so there is no setting, no tiles, no daily goals: the sentence is always there where it can be said, in the hint style, in a block of its own with the tags, set apart by a hairline: after the notes: from 900px it ends the column beside the preparation, narrower it ends the page, after the preparation and the notes. Approved mock: `docs/mocks/nutrition.html`. Each ingredient's calories can be shown from the recipe page's ⋯ menu (see "Calories per ingredient" below).

## Where the numbers come from

- **A website's own figures.** A link import reads schema.org's `nutrition` (`parseNutrition` in `src/lib/recipeImport/jsonLd.ts`: calories required, kJ converted, missing grams counted as 0) and keeps them as `nutrition.page` with the stamp of the lines and servings they were for (`pageStamp`). They are shown as given ("Per serving 268 kcal …", with "From example.com" on a line of its own), without "about", while the ingredients and servings are as imported. Once either changes, the recipe is estimated like any other.
- **An estimate from the ingredients.** The first time a recipe is opened (`useNutrition` in `src/lib/useNutrition.ts`, on the recipe page), the lines that have no values yet, or whose values were made for another version of the line, are sent to `POST /nutrition` (`src/app/nutrition+api.ts`, `src/lib/recipeImport/nutrition.ts`): each line as the list writes it, with its weight when it is given in g or kg. The model answers, per line, its weight in grams, the common food it is (one of the keys of the food table) and its name with the article as "most of it comes from" needs it, in English and German (German in the dative: "den Eiern", "dem Feta"). The server looks the food up in `src/lib/nutrition/foods.ts` (about 330 foods per 100 g, from USDA FoodData Central SR Legacy, public domain, credited on `/credits`) and answers the values for the line as written; a weight the app gave wins over the model's, and a food not in the table, or a line that can't be weighed, gets null. Only server code imports the table, so the app's bundle doesn't carry it. The question is asked with the model's thinking at `minimal` (`askModel`'s `thinking`): it needs no reasoning, and hidden thinking would only cost output tokens; if Google turns the level down (`400`), it is asked once more without it.

The answers are stored on the recipe (`repository.setNutrition`, only if the recipe is still the one it was worked out for; otherwise it is asked again) and sync with it, so a recipe is worked out once for everyone who has it. After an edit only the changed lines are asked again (each line's `stamp`, `lineStamp`). Imports, recipes written by hand, recipes from files and older recipes all take this one path; imports don't call the model for nutrition.

The same request can carry a second question, what the ingredients contain (`diet`), for someone with food preferences; its answers are kept beside the lines' values as `nutrition.diet` (`docs/features/food-preferences.md`).

## The sentence

`shownNutrition` (`src/lib/nutrition/nutrition.ts`, pure and tested) says what there is: the page's figures while their stamp holds, an estimate once every line has its values and the total is above 0 kcal, otherwise nothing. `nutritionSentence` (`src/lib/nutrition/sentence.ts`, tested) writes it:

- per serving when the recipe has servings, else for the whole recipe ("The whole recipe has about …"). Per serving stays the same when the servings stepper changes; it describes a serving, not the amounts shown;
- a number and its unit joined by a no-break space, so they stay on one line;
- rounded: kcal to whole numbers, tens from 1000; grams to whole grams; numbers as `formatAmount` writes them;
- "Most of it comes from …" names one ingredient that gives more than half the calories, or two that do together (an ingredient listed twice counts once), only when the model gave their names in the app's language;
- "Estimated from the ingredients." ends it, quietly, with no mark of its own. A line with an amount that couldn't be weighed is named: "(vanilla pod not counted)", up to two, else counted ("(3 ingredients not counted)"), in brackets so no article is needed. A line without an amount ("salt, to taste") isn't missed.

States on the recipe page:

| State | What shows |
| --- | --- |
| Estimated | The sentence |
| From the website | The sentence with the page's figures and where they are from |
| Partly counted | The sentence, naming what isn't counted |
| Being worked out | Three `Skeleton small` lines (as tall as three lines of hint text), read out as "Estimating nutrition…" |
| Nothing to say (no amounts, offline, over the limit, the model failed) | No line at all |

A recipe someone sent (`/sent/[token]`) shows what it carries and never asks. The translation of a recipe doesn't change its nutrition: it is worked out from the recipe as written (`shownNutrition(recipe)` on the recipe page, not the translated one), while left-out lines are named as the list shows them.

## Asking and limits

`useNutrition` asks once per recipe and set of lines while the app runs; without a connection it asks again after a minute, after any other failure not until the app starts anew, so a recipe the model can't do never loops. The server route counts against its own limit (`nutritionLimits` in `src/lib/recipeImport/importLimit.ts`: 60 a day without an account, 300 with one), separate from imports. Without a model key (`503`) or over the limit (`429`) the page simply shows no sentence.

## Calories per ingredient

For an estimate (a website's figures have no values per line), the recipe page's ⋯ menu has "Show calories per ingredient" in its first group, with what changes the page in front of you (after "Start over" while cooking has begun; the flame icon). It is kept only while the page is open, like cooking mode, and the item then reads "Hide calories per ingredient". While on, each ingredient row shows its calories at its end, in the hint style with figures of one width (`CheckRow detail`), for the servings shown: they change with the stepper like the amounts. A line that couldn't be weighed, or that rounds to 0 kcal (salt), shows none. The figures fade in and out (`motion.base`, at once with reduced motion); the label makes room for them.
There is no total: the sentence stays as it is, per serving, and says enough.

## Screen atlas

Recipe page: `full` (estimated, "most of it" from the coconut milk and the butter beans), `long` (partly counted: the vanilla pod), `nutritionFromPage` (the shakshuka with its page's figures), `nutritionWorking` (the lines), `nutritionPerIngredient` (calories per ingredient shown, scene `nutritionPerIngredient`). `nutritionFromPage` shows its "From example.com" line. The sentence and its lines come and go in a `Presence swap`.

Only a recipe the person may change is worked out: storing the answer is a change, and in a collection they may only view, sync would turn it into a copy of their own. A view-only recipe shows what an editor's device worked out. The made-up recipes carry their values in `src/lib/atlas/fixtures.ts` (`estimated`, `fromPage`).

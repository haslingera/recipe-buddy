# Just cook

Cooking without a recipe: what is at home, a dish built around it part by part, a flavour for it, and then ideas for what it could be. Approved in `docs/mocks/just-cook-steps.html` (steps 1 to 3) and `docs/mocks/just-cook.html` (the ideas and an idea's recipe; its own steps 1 to 3 are out of date).

**A beta feature.** The owner isn't sure of the concept yet, so it is off until someone turns it on in Settings › Beta (`src/lib/beta.ts`, kept on the device and not synced). Off, it has no tab and `/just-cook` leads to Recipes; where the developer tools show, the address opens it anyway (the screen atlas), and its tab is there while it is in front. The empty page the web shows while it loads never counts its tab, as the server can't know.

## The steps

The page (`src/app/(tabs)/(kitchen)/just-cook.tsx`) keeps its title and its buttons in place; only what is on the sheet changes, fading in (120 ms) at its top. Each step says its number, what it asks and a line about it (`StepHead`), and is set on the two halves of the recipe form's twelve columns from 640px (`Halves`), in one column on a phone.

1. **What do you have at home?** (`HomeStep`) A field to type in, then up to twelve chips of what was bought lately (the grocery list's memory, `useBoughtBefore`), only things the table knows and the person eats. On a computer and a tablet the field is on the page: **Add** at its end adds exactly what is typed, and so does Enter; what it could become is the faint rest of the name that tab takes (→ only fills it in), or on a touch screen up to three chips under the field. **On a phone** it is the grocery list's line, docked over the tabs with Next beside it (`HomeLine`, `DockedLine action.words`); on the on-screen keyboard the first chip over it is what is typed, as it is, and the next ones what it could become. Amounts are dropped (`useThingNames` has the names for both). What is typed lands as a chip on the page, or is selected among the bought ones when it is one of them; tapped away, it is gone. Next brings along what is typed and not added.
2. **Build your dish** (`DishStep`) Six parts: vegetable, protein and carbs make it a meal; fat, acid and crunch make it interesting. A row says what is in it and how many, and opens onto what goes with it; one thing can fill several (tomatoes are a vegetable and sour). One row is open in each of the two cards at most: opening one closes only the other in its own card. The first part without anything is open on arrival; after that only the person opens and closes them. What a row offers is put in order as it opens, so nothing in it moves. When the row above closes and takes the title under the page's bar, the page glides back to it. Things the table doesn't know are named over the parts ("Also in it"). All of it can be left out.
3. **Pick your flavour** (`FlavourStep`) All six flavours as one choice, each with its spices, the best match first and chosen, "As it is" last. Under them the spices of the chosen one as chips: one tapped away also leaves the flavour's line and is remembered on the device for good, in every flavour (`useMissingJars`).
4. **What sounds good?** (`IdeasStep`) Three ideas, each only a title, how long it takes, what it is like in a few words, and a drawing, in the rows of the recipe list (`RowList`: the same quiet drawing, a hairline between two). "More ideas" shows three more, once; then it stays, greyed out. All six are asked for in the first question (`mostIdeas`), so they are there at once; only if fewer came is there a second one, with the titles that are there. While they are thought up three grey rows stand in their place (`MediaRowSkeleton`), under the last idea when it is for more; the ideas fade in there (250 ms), and the page never scrolls by itself. Without an answer the step says so and its button is "Try again"; at the day's limit it says that, and the ideas that are there stay.

**Step 1 holds only what the person says is at home.** What is chosen in step 2 belongs to the dish and is not shown in step 1 (`Session.home` says what was). Things from step 1 show as chosen in step 2; taken out there, they are out of step 1 too, and put straight back they are in it again.

**Back and Next** are in the same place in every step: from 640px in the row of the step's heading, at the sheet's right edge, part of the page (`AnswerDock steps="inHeading"`), on a phone, or with the system's text much larger, over the tabs (`steps="overTabs"`), and on the on-screen keyboard while one types. In step 1 on a phone Next shares its row with the line. Next is greyed out while there is nothing to go on with, never hidden. ⌘/Ctrl+Enter goes on (`useSubmitKey`); the button names the keys from 900px. Pressing the tab while it shows goes to step 1; Android's back goes one step back first.

## The table

`src/lib/justCook/ingredients.ts` holds about 70 ingredients: the parts each fills (the main one first), what each goes with, what it contains (for food preferences) and its other names. `flavours.ts` holds the flavours, their jars and what they suit. Suggestions (`dish.ts`) are those that go with most of what is there; no model is asked in these steps. A thing keeps the name it was bought or typed under: Gouda counts as a hard cheese and is still called Gouda.

## Where the ideas come from

`useIdeas` posts to `/dish-ideas` (`src/app/dish-ideas+api.ts`; `/just-cook` is the page): the things and jars by name, the flavour, the language, the food preferences, and for more ideas the titles that are there. Nothing about who asks is in it. The prompt and the check of the answer are in `src/lib/recipeImport/dishIdeas.ts`; the shape both sides agree on, and what the server accepts, in `src/lib/justCook/ideas.ts`. The model names the drawing too (`dishKinds`); one it makes up is replaced by what the title says. An idea seen already is dropped. The model is asked with a temperature of 1, not the 0 of the imports: so that asked again it comes up with something else. When Google turns the question down because the model's quota for the whole app is used up (429, `QuotaError`), the answer is `busy`: the step and the idea's page say to try again later, not to check the connection.

It has a daily limit of its own, a question counting once: 40 a day with an account, 10 without (`importLimit.ts`, kind `ideas`), so it never takes away imports.

The ideas belong to the question (`ideasKey`: things, jars, flavour, food preferences, language). Going back and changing nothing shows the same ones; any change asks anew when the step is opened, never while the page is in the background. A question on its way goes on when the step is left, and is not asked twice.

## An idea's recipe

Pressing an idea opens it in its tab (`/cook/[idea]`, `src/app/(tabs)/(kitchen)/cook/[idea].tsx`): the page of a recipe someone sent (`RecipeView`), with the plum hat in the note on top, as RecipeBuddy wrote it. The name, drawing and time come from the idea and are there at once; the ingredients and steps are written then (`useIdeaRecipe` posts to `/idea-recipe`, `src/app/idea-recipe+api.ts`; prompt and check in `src/lib/recipeImport/ideaRecipe.ts`), with grey lines in their place, and fade in. Its times add up to what the idea said. Writing has its own daily limit: 60 with an account, 15 without (kind `ideaRecipes`).

It is cooked like any recipe before it is saved: servings, ticks, cooking mode, substitutes, timers (one leads back to this page), nutrition and the hints for food preferences, which are kept with the idea rather than in the database (`keepIdeaNutrition`). For ticks and timers it goes by `idea-<id>` (`ideaRecipeId`).

**Save** puts it among the recipes with the source "RecipeBuddy", from then on a recipe like any other; the note then has "Open", and the list of ideas says it is saved. Deleted there, it can be saved again (`useSavedIdeas`). Saved, its cover drawing goes by its title, as for every recipe, so it can differ from the idea's. If writing fails, the page says so with "Try again"; at the day's limit it says that. Either way the idea stays in the list, and opening it again tries again by itself.

Asking for ideas for another dish replaces the list, but the last six whose recipe was written are kept out of sight (`before` in `session.ts`), so a timer still leads back to a dish that is on the stove. Ticks and timers stay with the idea when it is saved; the saved recipe starts fresh.

## Food preferences

Suggestions leave out what the person doesn't eat, in the chips, in the parts, in the flavours and while typing; a line says so. While typing, someone who leaves something out is offered only what the table knows, since anything else could contain it. What someone types themselves is taken as it is.

## What is kept

**Starting over.** "Start over", in the "⋯" beside the title on every step (once something is chosen) and under the ideas, clears everything chosen and goes to step 1 (`startedOver`); a toast offers Undo until something else is chosen. Once an idea was saved the dish is done: coming back from its page still shows the ideas, but the next visit to Just cook starts afresh (`startAfterSaved`; on the web a reload is a visit too). An unsaved dish stays for the day. Recipes already written are kept either way (`before`, the last six), as one may be on the stove with a timer leading back to it.

The step, the things (and which of them came in step 2), the flavour and the ideas with their recipes are kept on the device for a day without use (`session.ts`), not synced.

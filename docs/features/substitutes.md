# A missing ingredient

Under the ingredients of a recipe: "Missing something? Swap it out". It explains what an ingredient does in this dish and what can replace it, and writes the choice into the page for this time cooking. Approved mock: `docs/mocks/missing-ingredient.html`.

## On the page (`RecipeView`)

- The link opens a sheet, "What are you missing?" (`MissingSheet`): the ingredients as they stand on the page, as rows with arrows, under their groups. Pressing one opens its own sheet in its place; closing either leads back to the page. The list on the page never changes for it: turning it into the one to choose from was tried, but its rows didn't look pressable and the "Never mind" that ended it said too little on its own.
- Holding an ingredient opens its sheet directly. With a mouse there is no holding: a ⋯ shows while the row is hovered (`Menu size="row"`, the row keeps its hover while its menu is open, which lies over the row, `atRowEnd`), with "Swap it out" and "Add to grocery list", which puts that one (or what it was swapped for; one left out itself) on the list at once.
- Not offered while the recipe is still being translated (the answer is written into the steps as they read), nor while cooking from 900px, where the buttons under the ingredients are away too.

## The sheet (`IngredientSheet`)

- What it does and what the dish is like without it, in two sentences with the key words in semibold. Then up to five substitutes, the closest first: what is needed as the title ("Double cream and stock"), the amounts and how it compares under it. Water is never in the title: everyone has it.
- "I have none of these" is always the last choice: a way around it with what is there, leaving it out, or (`needed`) that the dish can't do without it. Then the button puts the ingredient on the grocery list instead.
- Everything is said from the start: each substitute's amounts, how it compares and what to do differently, and how to do without. The button is there from the start too, greyed until something is chosen, under a hairline where the scrolling list ends, with the same room (24) on every side. So choosing moves nothing: a line that opened under the chosen row, and the button arriving with it, were too much moving at once. Opened again for something swapped, its choice is selected and "I have it after all" undoes it.
- On a wide screen the card hangs from a fixed place (`Sheet steady`): only its lower edge moves as the answer arrives.
- The last line names the country the substitutes were picked for, and says to check allergies oneself. The app never says something is safe for an allergy.

## What a choice changes

Only this time cooking: it is kept with the ticks (`swaps` in `src/lib/cookingProgressRules.ts`, by the ingredient's place in the list) and goes with them (three hours, Start over, an edited recipe). Shown in another language, the recipe has other words, so a swap waits until it is back in the one it was made in (`texts`). The saved recipe, the notes and the nutrition stay as they are.

- The ingredient's row: the substitute with "instead of coconut milk", or, left out, the ingredient itself crossed out with "Left out." and how to do without it. Its box is greyed and can't be ticked (`CheckRow onOutPress`); pressing it opens its sheet, where "I have it after all" brings it back.
- The steps (`changedStep` in `src/lib/substitutes.ts`): the words crossed out each time they are named, what takes their place and the advice in semibold (`Text mark`). While cooking, the ingredients under a step follow, with the step's share.
- Sharing the ingredients and the grocery list use what is cooked with (`swappedIngredients`), without the water.
- All amounts follow the servings and the unit view, also those inside the sentences: the model writes them in braces (`{350 ml}`), the app fills them in (`src/lib/swapText.ts`).

## Asking (`/substitutes`)

`src/lib/useSubstitutes.ts` posts the recipe's lines and steps as shown, the ingredient's place, the language and the device's region (`expo-localization`, the region set on the device, never a location) to `src/app/substitutes+api.ts`. The prompt and the check of the answer are in `src/lib/recipeImport/substitutes.ts`: the model may only name what ordinary supermarkets in that country sell, under the name it has there ("Schlagobers" in Austria, "double cream" in the UK, "heavy cream" in the US).

- The answer is checked: at most five, no two of the same thing, only words that stand in the step are crossed out, and what the model forgot to cross out is added.
- It has a daily limit of its own (30 without an account, 150 with one, `importLimit.ts`), so asking never uses up imports.
- Answers stay on the device (`recipe.substitutes` in localStorage, the last 80, never synced), keyed by the whole question: looking again is at once and works offline, and an edited recipe, another language or country asks anew.
- Offline, over the limit and failed each have a sentence in the sheet; all but the limit have "Try again".

The `swap` knob shows every state with made-up answers (`src/lib/atlas/substitutes.ts`).

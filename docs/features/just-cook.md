# Just cook

Cooking without a recipe: what is at home, a dish built around it part by part, a flavour for it, and then ideas for what it could be. Approved in `docs/mocks/just-cook-steps.html` (steps 1 to 3) and `docs/mocks/just-cook.html` (the ideas and an idea's recipe; its own steps 1 to 3 are out of date).

**Not finished.** Steps 1 to 3 are built; the ideas (step 4) and an idea's recipe are not, so "Show ideas" is disabled. Until then the tab shows only where the developer tools do (`justCookShown`, `src/lib/justCook/ready.ts`): local development, previews and the `dev` alias, never the production web app or the Android app. Elsewhere `/just-cook` leads to the overview.

## The steps

The page (`src/app/(tabs)/(kitchen)/just-cook.tsx`) keeps its title and its buttons in place; only what is on the sheet changes, fading in (120 ms) at its top. Each step says its number, what it asks and a line about it (`StepHead`), and is set on the two halves of the recipe form's twelve columns from 640px (`Halves`), in one column on a phone.

1. **What do you have at home?** (`HomeStep`) A field to type in, then up to twelve chips of what was bought lately (the grocery list's memory, `useBoughtBefore`), only things the table knows and the person eats. **Add**, at the field's end while something is written, adds exactly that, and so does Enter; amounts are dropped. What it could become is offered beside it: with a real keyboard as the faint rest of the name that tab takes (→ only fills it in), on a touch screen as up to three chips under the field. What is typed lands as a chip under the field, or is selected among the bought ones when it is one of them; tapped away, it is gone. Next brings along what is typed and not added.
2. **Build your dish** (`DishStep`) Six parts: vegetable, protein and carbs make it a meal; fat, acid and crunch make it interesting. A row says what is in it and how many, and opens onto what goes with it; one thing can fill several (tomatoes are a vegetable and sour). One row is open in each of the two cards at most: opening one closes only the other in its own card. The first part without anything is open on arrival; after that only the person opens and closes them. What a row offers is put in order as it opens, so nothing in it moves. When the row above closes and takes the title under the page's bar, the page glides back to it. Things the table doesn't know are named over the parts ("Also in it"). All of it can be left out.
3. **Pick your flavour** (`FlavourStep`) All six flavours as one choice, each with its spices, the best match first and chosen, "As it is" last. Under them the spices of the chosen one as chips: one tapped away also leaves the flavour's line and is remembered on the device for good, in every flavour (`useMissingJars`).

**Step 1 holds only what the person says is at home.** What is chosen in step 2 belongs to the dish and is not shown in step 1 (`Session.home` says what was). Things from step 1 show as chosen in step 2; taken out there, they are out of step 1 too, and put straight back they are in it again.

**Back and Next** are in the same place in every step: from 640px in the row of the step's heading, at the sheet's right edge, part of the page (`AnswerDock steps="inHeading"`), on a phone, or with the system's text much larger, over the tabs (`steps="overTabs"`), and on the on-screen keyboard while one types, with the field and the names under it kept above them. Next is greyed out while there is nothing to go on with, never hidden. ⌘/Ctrl+Enter goes on (`useSubmitKey`); the button names the keys from 900px. Pressing the tab while it shows goes to step 1; Android's back goes one step back first.

## The table

`src/lib/justCook/ingredients.ts` holds about 70 ingredients: the parts each fills (the main one first), what each goes with, what it contains (for food preferences) and its other names. `flavours.ts` holds the flavours, their jars and what they suit. Suggestions (`dish.ts`) are those that go with most of what is there; no model is asked in these steps. A thing keeps the name it was bought or typed under: Gouda counts as a hard cheese and is still called Gouda.

## Food preferences

Suggestions leave out what the person doesn't eat, in the chips, in the parts, in the flavours and while typing; a line says so. While typing, someone who leaves something out is offered only what the table knows, since anything else could contain it. What someone types themselves is taken as it is.

## What is kept

The step, the things (and which of them came in step 2) and the flavour are kept on the device for a day without use (`session.ts`), not synced.

# Just cook

Cooking without a recipe: what is at home, a dish built around it part by part, a flavour for it, and then ideas for what it could be. Approved in `docs/mocks/just-cook.html`.

**Not finished.** Steps 1 to 3 are built; the ideas (step 4) and an idea's recipe are not, so "Show ideas" is disabled. Until then the tab shows only where the developer tools do (`justCookShown`, `src/lib/justCook/ready.ts`): local development, previews and the `dev` alias, never the production web app or the Android app. Elsewhere `/just-cook` leads to the overview.

## The steps

The page (`src/app/(tabs)/(kitchen)/just-cook.tsx`) keeps its title and its buttons in place; only what is on the sheet changes, fading in (`motion.fast`) at its top. Each step says its number and what it asks (`StepHead`).

1. **What do you have at home?** (`HomeStep`) Chips of what was bought lately (the grocery list's memory, `useBoughtBefore`), only things the table knows and the person eats. Anything else is typed in the docked line, amounts dropped; it joins under "Added by you". One tapped away stays there, not chosen, until the step is left.
2. **Build your dish** (`DishStep`) Six parts: vegetable, protein and carbs make it a meal; fat, acid and crunch make it taste good. A part is ticked once something fills it; one thing can fill several (tomatoes are a vegetable and sour). The first part without anything is open; after that only the person opens and closes them. What a row offers is worked out as it opens, so nothing in it moves. Things the table doesn't know are named over the parts ("Also in it"). All of it can be left out.
3. **Pick your flavour** (`FlavourStep`) Flavours from jars that keep for months, the three that suit best first and "As it is" last. The first is chosen. A jar tapped away is remembered on the device for good (`useMissingJars`).

From 640px the buttons are on the title's line (`AnswerDock steps="title"`), on a phone over the tabs (`steps="overTabs"`), in step 1 beside the docked line. ⌘/Ctrl+Enter goes on (`useSubmitKey`). From 900px steps 2 and 3 have two columns. Pressing the tab while it shows goes to step 1; Android's back goes one step back first.

## The table

`src/lib/justCook/ingredients.ts` holds about 70 ingredients: the parts each fills (the main one first), what each goes with, what it contains (for food preferences) and its other names. `flavours.ts` holds the flavours, their jars and what they suit. Suggestions (`dish.ts`) are those that go with most of what is there; no model is asked in these steps. A thing keeps the name it was bought or typed under: Gouda counts as a hard cheese and is still called Gouda.

## Food preferences

Suggestions leave out what the person doesn't eat, in the chips, in the parts, in the flavours and while typing; a line says so. While typing, someone who leaves something out is offered only what the table knows, since anything else could contain it. What someone types themselves is taken as it is.

## What is kept

The step, the things and the flavour are kept on the device for a day without use (`session.ts`), not synced.

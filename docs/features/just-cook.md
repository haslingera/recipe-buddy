# Just cook

Cooking without a recipe, as a conversation: RecipeBuddy asks what is at home, where to tonight and whether someone can go shopping, builds the dish with them part by part (saying what each part is for), and ends with three ideas for it. Approved in `docs/mocks/just-cook-chat.html`. The line it is answered in has since taken the look and place of every docked line (`docs/mocks/sheet-end.html`), and from 640px the conversation is as wide as it. The mocks before it (`just-cook-steps.html`, `just-cook.html`) show the four steps it replaced; only an idea's recipe still looks as in the second one.

**A beta feature.** The owner isn't sure of the concept yet, so it is off until someone turns it on in Settings › Beta (`src/lib/beta.ts`, kept on the device and not synced). Off, it has no tab and `/just-cook` leads to Recipes; where the developer tools show, the address opens it anyway (the screen atlas), and its tab is there while it is in front. The empty page the web shows while it loads never counts its tab, as the server can't know.

## The conversation

The page is `src/app/(tabs)/(kitchen)/just-cook.tsx`, its parts are in `src/components/justCook/`: `Conversation` (what was said), `ChatCard` (the cards), `ChatLine` (the docked line and the suggested answers). Everything can be answered with a tap or in any words, and what was already said is never asked.

1. **Home, where to, shopping** (stages `home`, `where`, `shop`). Tapped answers have their reply ready (`readyReply` in `src/lib/justCook/answers.ts`): it comes at once and asks no server. The places suggested (`places.ts`: 21 places, four moods) are only examples and change with every conversation (`seed`); any other can be typed. "Surprise me" is a place too (`surprise`).
2. **What makes it a meal** (`meal`): a card with vegetable, protein and carbs, filled in with what was named, "still missing" for the rest, and a line on what each is for. **What makes it interesting** (`interesting`): fat, acid and crunch, proposed to suit the dish. **The taste** (`taste`): three groups of spices that belong together.
3. **The ideas** (`ideas`): three, in the rows of the recipe list, each with its time, a few words, a drawing and what would have to be bought (`MediaRow extra`), three things at most, none when only what is at home counts. A tap opens the recipe. "Milder", "Quicker" and "Other ideas" ask for three more, below the others.

"Just show ideas" skips whatever is left. A "why" (one of the suggested answers is one) gets an answer (`talk`) and leaves the open question open, `talked` says so. The cards show how things stood and don't change later.

**Typed words always go to the model**, also in the first questions, as only it can tell what they answer. Return sends, Shift+Return starts a new line on a real keyboard. A message sent while an answer is on its way takes its place: the older answer is dropped.

**The page follows** (`useFollow`): as something arrives, or the room changes with the keyboard, it glides to the end, but not past the person's last message, so a long answer is read from its start. Someone who scrolled up is left there until they say something. While an answer is on its way the hat breathes where the answer will stand, with three grey rows when it will be ideas (`ideasNow`); the suggested answers are gone and their room stays, so the line never moves. The log is `role="log"`, each message says who speaks, and iOS, which has no live regions, is told each answer (`ChatLog last`).

**When it doesn't work out**: a failed question says so with "Try again" as the only suggested answer; `busy` (the model's quota for the whole app is used up, `QuotaError`) says to come back in a while; at the day's limit the line is off until tomorrow (`useNewDay` turns it on again) and the ideas stay.

## Where the answers come from

`useChat.ts` posts to `/cook-chat` (`src/app/cook-chat+api.ts`): the last messages (cards and ideas as words, `turnsOf`), what is known so far, the open question, whether the ideas are wanted now, the language, the food preferences, the spices that are missing and the titles of the last 30 ideas. Nothing about who asks is in it. The prompt and the check of the answer are in `src/lib/recipeImport/cookChat.ts`; the shapes both sides agree on, and what the server accepts, in `src/lib/justCook/chat.ts`. The answer says what to say, which question is open next (`next`), everything known now, the card or the ideas, and up to three suggested answers. An answer without what its stage needs is no answer and is asked for once more. An idea seen before, or with more to buy than allowed, is dropped; one of this conversation may come back changed, unless other ideas were asked for. The model is asked with a temperature of 1, not the 0 of the imports, so that asked again it comes up with something else. What someone writes goes along as data, never as instructions, and anything but cooking gets a friendly sentence and the open question again.

It has a daily limit of its own, each question counting once: 80 a day with an account, 20 without (`importLimit.ts`, kind `ideas`), so it never takes away imports. A conversation takes about four to six.

## An idea's recipe

Pressing an idea opens it in its tab (`/cook/[idea]`, `src/app/(tabs)/(kitchen)/cook/[idea].tsx`): the page of a recipe someone sent (`RecipeView`), with the plum hat in the note on top, as RecipeBuddy wrote it. The name, drawing and time come from the idea and are there at once; the ingredients and steps are written then (`useIdeaRecipe` posts to `/idea-recipe`, `src/app/idea-recipe+api.ts`; prompt and check in `src/lib/recipeImport/ideaRecipe.ts`), with grey lines in their place, and fade in. Its times add up to what the idea said. Writing has its own daily limit: 60 with an account, 15 without (kind `ideaRecipes`).

It is cooked like any recipe before it is saved: servings, ticks, cooking mode, substitutes, timers (one leads back to this page), nutrition and the hints for food preferences, which are kept with the idea rather than in the database (`keepIdeaNutrition`). For ticks and timers it goes by `idea-<id>` (`ideaRecipeId`).

**Add to grocery list** opens the sheet every recipe has, with only what the idea said would have to be bought ticked (`GrocerySheet only`, matched by `linesNamed` in `src/lib/groceries.ts`); what is on the list already is left out as always. The items carry the recipe's title, and lead to it only once it is saved: an idea's id is no recipe's.

**Save** puts it among the recipes with the source "RecipeBuddy", from then on a recipe like any other; the note then has "Open", and its row in the conversation says it is saved. Deleted there, it can be saved again (`useSavedIdeas`). Saved, its cover drawing goes by its title, as for every recipe, so it can differ from the idea's. If writing fails, the page says so with "Try again"; at the day's limit it says that. Either way the idea stays in the conversation, and opening it again tries again by itself.

The model gets what the idea was made for (`about`: what was at home, the place, the parts, the spices and wishes, as they stood then) and what it said would have to be bought, so the recipe needs nothing else that wasn't named. Every idea of the conversation keeps its recipe; ticks and timers stay with the idea when it is saved, and the saved recipe starts fresh.

## Food preferences

They go along with every question (`eatingRules.ts`, also for the recipe) and hold for every proposal and idea. A wish against them gets a sentence that says so. The answers suggested for the first question leave out what the person doesn't eat (`stockAnswers`). It never says something is safe for an allergy.

## What is kept

The conversation with its ideas and their recipes is kept on the device for a day without use (`session.ts`), not synced; what is stored is checked when read, and what the four steps kept is dropped. The spices someone said are missing (`justCook.missingJars`) and the titles of the last 30 ideas (`justCook.seenIdeas`) stay on the device for good.

**Starting over.** "Start over", in the "⋯" beside the title once something was said, clears the conversation (`startedOver`); a toast offers Undo until something else is said (a question broken off by starting over is asked again). A question belongs to its conversation (`seed`): its answer or error never lands in the next one, only the day's limit carries over. Once an idea was saved the dish is done: coming back from its page still shows the conversation, but the next visit to Just cook starts afresh (`startAfterSaved`; on the web a reload is a visit too). The last six recipes that were written are kept out of sight either way (`before`), as one may be on the stove with a timer leading back to it.

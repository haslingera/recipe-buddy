@AGENTS.md

# RecipeBuddy

A personal recipe collection. Recipes come in via a link, a photo, or are written by hand. The app stores the complete recipe so the original is no longer needed (only a note on where it came from). Cooking happens right in the app.

Platforms: iOS, Android and web from one codebase. All three are tested.

## Documentation language

Everything on GitHub is written in English: commit messages, branch names, pull request titles and descriptions, issues, code comments, and docs such as this file. Only the in-app texts are bilingual (see below).

## App languages

German and English. The default is the device language; it can be fixed in the settings (stored via `expo-sqlite/localStorage`).

- The texts the operating system shows itself (the iOS camera and photo permission dialogs) are the exception: they follow the device language, not the setting, and live in `app.json` (English, from the image picker plugin) and `locales/de.json` (German). Everything else in the app goes through `t()`.
- Every visible text goes through `t()` from `useLanguage()` (`src/i18n/`). Never hard-code UI text in components.
- Add new texts in both languages in `src/i18n/translations.ts`. English is tied to German through the `Translations` type, so a missing key fails the typecheck.
- Format numbers and times with the helpers in `src/lib/format.ts`, which respect the active language.

## Tech stack

- Expo (SDK 58) with TypeScript, Expo Router (routes in `src/app/`)
- React Compiler (`experiments.reactCompiler` in `app.json`): it remembers what a component rendered, so what didn't change isn't rendered again. It leaves out a component it can't follow (an ESLint rule for React switched off in it, a `try` without `catch`), which then renders every time as before; `'use no memo'` at the top of one leaves it out on purpose. It is kept out of the native fingerprint (`fingerprint.config.js`), as it only changes the JavaScript
- Local data: `expo-sqlite` on iOS and Android, IndexedDB via Dexie on the web (SQLite's browser storage locks the database to a single tab)
- IDs: UUIDs via `expo-crypto`
- Server code: Expo Router API routes (`src/app/*+api.ts`) on EAS Hosting, which is why `web.output` is `"server"`
- Supabase: account, sync and (phase 7) sharing; see `docs/features/account-and-sync.md`

## Where the details are

This file holds the rules. How each part of the app works, down to the component, lives in `docs/`. **Before changing a part, read its doc; after changing it, update the doc in the same pull request.** A doc that no longer matches the code is a bug.

| Part | Doc |
| --- | --- |
| Recipe, grocery item, storage (SQLite and IndexedDB), sync bookkeeping | `docs/features/data-model.md` |
| Cover photos | `docs/features/cover-photos.md` |
| Cooking mode, servings, step ingredients, timers | `docs/features/cooking-mode.md` |
| A missing ingredient: what it does, what can replace it, the swap on the page | `docs/features/substitutes.md` |
| Import from a link or photos, the model on every import, links while offline | `docs/features/import.md` |
| The browser extension: its popup and build, the page it hands over, the line on the Add page | `docs/features/browser-extension.md` |
| Nutrition: the sentence under the ingredients, the food table, `/nutrition` | `docs/features/nutrition.md` |
| Just cook: a conversation from what is at home to three ideas, and an idea's recipe | `docs/features/just-cook.md` |
| Food preferences (diet, always without, dislikes) and the hints after ingredients | `docs/features/food-preferences.md` |
| Translations | `docs/features/translations.md` |
| Notes and rating | `docs/features/notes-and-rating.md` |
| Search, filters and tags, tidying up tags | `docs/features/search-and-tags.md` |
| Sharing the ingredients, unit view | `docs/features/share-ingredients-and-units.md` |
| Sets of recipes (collections) | `docs/features/collections.md` |
| Cookbooks | `docs/features/cookbooks.md` |
| Row menus, selecting several | `docs/features/selection.md` |
| Grocery list | `docs/features/grocery-list.md` |
| Sharing your recipes | `docs/features/sharing.md` |
| Sending a recipe | `docs/features/send-recipe.md` |
| Android app links | `docs/features/app-links.md` |
| The web app on a home screen: the manifest, its icons, the status bar | `docs/features/installed-web-app.md` |
| Account and sync | `docs/features/account-and-sync.md` |
| Import and export of files | `docs/features/import-export.md` |
| The keyboard | `docs/features/keyboard.md` |
| Motion in the kit (durations, `Presence`, sheets, what may move) | `docs/design/motion.md` |
| How the kit's building blocks behave; catalog and screen atlas | `docs/design/kit-catalog-atlas.md` |
| Page layout: widths, titles, tab bar, add button, overview | `docs/design/layout.md` |
| The recipe form | `docs/design/recipe-form.md` |
| Android: pitfalls, known bugs | `docs/android.md` |
| Testing with several accounts | `docs/test-accounts.md` |
| How to test, the UI tools and flow tests | `docs/how-to-test.md` |
| Approved mocks | `docs/mocks/` |

## Data model

One recipe (`src/types/recipe.ts`). Screens only talk to `useRecipeRepository()` from `src/db` (interface in `src/db/repository.ts`), never to a database directly. Two implementations sit behind it:

- `src/db/index.tsx`: SQLite for iOS and Android (`recipes.ts`, `migrations.ts`)
- `src/db/index.web.tsx`: IndexedDB for the web; other open tabs are notified of changes via `BroadcastChannel`

Any change to the data model must be made in both implementations, through new migrations (SQLite) and a new `version()` (IndexedDB). The fields and the sync bookkeeping are in `docs/features/data-model.md`.

## Phases

1. **Foundation** (done): overview, an add button beside its title leading to a choice (link, photo, write it yourself), manual form, recipe detail, local storage, a cover photo per recipe (camera or gallery, fixed 4:3 ratio), and the motion foundation in the UI kit (animations, haptics, image component with fade-in, transitions)
2. **Cooking mode** (done): a switch on the recipe page that shows the preparation in large type and keeps the screen on, ingredients to tick off, scaling the servings, and linking ingredients to steps (shown under each step while cooking)
3. Import from a link (done): schema.org/Recipe (JSON-LD), LLM as fallback, always a draft to review first
4. Import from a photo (done): camera or gallery, vision model, the same review screen
5. Comfort (done): search, tags, sharing the ingredients to any app (the system's share sheet, e.g. to a shopping list app like Bring!), optional metric/US view of units (volume to ml, oz/lb to g, and in the metric view cups of dry foods with a dependable weight to grams: flour, sugar, lentils; liquids stay ml)
6. Account and sync (done): optional sign-in with an email code, recipes and photos synced between devices, sign-out and account deletion that keep the recipes on the device, limits on storage and on model imports
7. Sharing with partner and friends (done): sharing all your recipes with the people you cook with (invite link, everyone edits, whoever leaves keeps a copy), cookbooks to organize recipes, and sending a single recipe as a link that anyone can open and save a copy of

Rule: only build the current phase, don't get ahead of it. All seven are done; what comes after them is decided by the owner one step at a time. The first such step is the grocery list (`docs/features/grocery-list.md`).

Polish is not a phase of its own but runs through all of them: motion, imagery and micro-interactions live in the UI kit, so every screen of every phase is built at full visual quality from the start rather than polished afterwards. This counts as quality of the current phase, not as getting ahead.

## How a change gets to good quality

Mocks look right because they are seen while they are made. The app has to be seen too, in every state, and the parts that can't be seen here (iOS, Android) have to be named. These steps are part of every change, not extras.

**How much of this a change needs depends on its size.** Decide which kind it is at the start and say so in the pull request:

| Change | What it needs |
| --- | --- |
| Only server code (API routes and what only they use), a model's prompt, or docs, with no change to what the app sends or gets back | The checks in CI (1 below). The flow tests are left to CI, not run locally |
| Text, a small bug fix that changes no layout or motion | The checks in CI (1 below) and the flow tests (2) |
| A visible change to an existing screen or component | CI, the changed states shot and looked at (`ui:shoot`), the docs of that part, a "check on Android" list if it touches Android behaviour |
| A new screen, a new interaction or animation, anything with data or sync | All of it: sketches, spec mock with its build map, plan, compare, motion, the `ui-reviewer` agent, Android |

When in doubt, take the larger kind. A small fix that turns out to move something becomes the middle kind.

### 1. Before code: try it out, then mock it (where the time goes)

Changing a mock takes minutes; changing built code takes hours and leaves a mess to clean up. So the time goes in before any code: try things out until the idea is right, settle every detail in a mock, and only then build, as a faithful copy. Questions answered in the mock never come back as rework.

1. **Try things out (sketches).** For anything new, start with two or three deliberately different directions side by side (one named as the generic answer, with a recommendation; see "Three directions before one" under Design), fast and rough, each saying "Sketch, not a spec" on top. Show the references they follow (Mobbin; Things 3, Linear, Apple's apps …). Make them clickable where the idea is an interaction, so the owner can try it on the phone, not just look at it. Iterate here as often as needed: this is the cheap place. Nothing is built from a sketch.
2. **The spec mock.** The chosen direction becomes one mock that settles everything the build would otherwise have to guess (`docs/mocks/README.md`):
   - made of the app: the real components copied out of the catalog (`npm run ui:mock-kit`), the theme's values for anything new, and for a changed screen the app's own screenshots as its base;
   - every state that changes the layout (empty, long text, error, busy, keyboard up, German), one frame each, at real widths;
   - the motion played in the mock with the real durations and curves, and written down as numbers beside it: what moves, from where, how long, which curve, what happens with reduced motion. "Smooth" is not a spec;
   - **a build map**: for every piece, which kit component and prop it is, which pieces are new (and go into the kit and catalog first), which atlas states it needs, and what can't be shown on the web (Android). Deciding this now is what makes the build a copy instead of a reinterpretation;
   - the Android pitfalls checked against the design (`docs/android.md`): a design that needs a view inside text, or a label that won't fit, is changed in the mock, not discovered later.
   The owner approves it, it is saved as `docs/mocks/<feature>.html` in the pull request, and from then on it is the truth: a change of mind goes into the mock first, then into the code.
3. **Plan the data**, for anything with new state or data (storage, sync, a new screen, more than one screen): plan mode, and agree on the data flow and the list of states before writing code.
4. **One feature per pull request**, a few hundred lines. A request that holds several features becomes several pull requests, one after the other, each finished (checked, verified, reviewed) before the next starts.

### 2. While building: look at it

The build copies the mock; it doesn't redesign it. Follow the build map, piece by piece, and compare as you go, not at the end: a difference found after one component costs a minute, after the whole screen an afternoon. "Close enough" isn't: every remaining difference is either fixed or listed for the owner with its reason (usually a platform limit), and the mock is updated where the app has to differ. Claude can see the web app here (Playwright and Chromium are installed). Use the `verify-ui` skill (`.claude/skills/verify-ui/SKILL.md`):

- `npm run ui:shoot -- --states <screen.state,…>` after each screen or component: every changed state at 390, 768 and 1280px; add `--lang de` when text changed. Look at every sheet and fix what is off before moving on.
- `npm run ui:compare -- --mock docs/mocks/<feature>.html --state <screen.state>`: the mock and the app side by side. List every difference (spacing, type, color, radius, alignment, missing pieces) and fix it or say why it differs.
- `npm run ui:motion -- --state <screen.state> --do 'click=…'` for every animation added or changed: look at the filmstrip, compare the timing with the spec, and fix every layout shift it reports (a shift is a jump that should have been a transition).

### 3. Before calling it done

A change of the largest kind is done when all of this holds (the smaller kinds: what the table above names), and the pull request description says so:

1. `npx tsc --noEmit`, `npm run lint` and `npm test` pass.
2. The flow tests pass: `npm run e2e` (`e2e/`, about 2 minutes on the computer), and the two-people tests against the pull request's preview (`e2e/shared/`, `docs/how-to-test.md`). Both also run in CI. A new or changed flow gets its test in the same pull request: what a person does and what they then see, at phone and computer width.
3. The screens were shot and looked at, compared with the mock, and the motion was recorded where something moves. The differences that remain are listed with why.
4. The screen atlas (`src/lib/atlas/screens.ts`) has every new state, and the docs of the part that changed are up to date.
5. A second look: run the `ui-reviewer` agent (`.claude/agents/ui-reviewer.md`) with the mock, the screenshots and the diff, and `/code-review` for the code. Fix what they find or say why not.
6. **Android was tried.** The owner uses the Android app daily, and the web is not the phone. Anything touching the keyboard, gestures, scrolling, text layout, Reanimated, notifications, haptics or a native library gets a "check on Android" list in the pull request description (what to do, what should happen), which the owner tries on the phone. Never imply something was tried on Android when it wasn't. Know the pitfalls the web hides (no `View` inside `Text`, no lookbehind or named groups in regular expressions on Hermes, a new field focused before its room is open, button labels cut short): `docs/android.md`.
7. **More than one, in the expected order.** Try everything with more than one of it (many timers, a long list, long German text), and check things appear in the order a person expects (the steps' order, not whatever changes every second).
8. **Nothing just switches.** A row, chip or hint that comes and goes opens and closes its room (`Presence`), never simply appears or disappears, and a scroll to something the person asked for glides.

GitHub Actions runs 1 and the web flow tests on every pull request and every push to `main` (`.github/workflows/checks.yml`), and the web deploy with the two-people tests on each pull request's preview (`.github/workflows/web-deploy.yml`); a red check means not done. The screen atlas comparison runs only when the owner asks. The iPhone check (`.github/workflows/ios-check.yml`) photographs the iOS app in a simulator, only when started by hand (`docs/how-to-test.md`). There are no automated Android tests.

## Workflow

- Work happens on branches with pull requests against `main`, including from cloud sessions on the phone.
- Every pull request gets a web preview on EAS Hosting, and `main` is published as the production web version, both through `.github/workflows/web-deploy.yml` (GitHub Actions: `expo export` then `eas deploy`, needs the repository secret `EXPO_TOKEN`). It runs on GitHub's runners on purpose, so it uses no Expo CI/CD minutes. The preview link is posted as a PR comment. Each push to `main` is also deployed a second time with the developer tools at `https://recipe-buddy--dev.expo.app` (alias `dev`), on the same Supabase project as production but with its own EAS environment, `development` (see the test login key in `docs/test-accounts.md`).
- Android test app: **never build a new Android app (APK) unless the owner explicitly asks for it in that conversation.** Builds run only manually via `.eas/workflows/android-build.yml` (`npx eas-cli@latest workflow:run .eas/workflows/android-build.yml`) or `eas build -p android --profile preview`. Every push to `main` runs `.github/workflows/android-update.yml` (GitHub Actions, needs the repository secret `EXPO_TOKEN`; no Expo CI/CD minutes), which only sends an over-the-air update on the `preview` channel, and only if an installed APK has the same native fingerprint. `fingerprint.config.js` keeps parts that never reach the native app (`web.output`, package.json's scripts) out of the fingerprint, so a new npm script doesn't silently stop the updates; check the workflow's "Publish Android update" step ran after a merge that should reach the phone. If a change touches the native side (new native library, app.json plugin changes), say so and ask whether a new build is wanted; the free plan has 15 Android builds a month.
- iPhone: every push to `main` also runs `.github/workflows/ios-update.yml` (GitHub Actions, the same `EXPO_TOKEN`; no builds), which publishes the app for iOS to the update branch `expo-go`, opened in Expo Go from one link (`docs/how-to-test.md`). `scripts/expo-go-runtime.mjs` labels it for Expo Go in the workflow only: never commit the `runtimeVersion` it writes to `app.json`.
- Before every commit: `npx tsc --noEmit`, `npm run lint` and `npm test`; before a pull request is called done also `npm run e2e` (left to CI for the first kind in the table above), the two-people tests and the rest of "Before calling it done" above.
- Throwaway files (screenshots, scripts, mock drafts) go in the session's scratch folder, never into the repository; an approved mock goes into `docs/mocks/` (see above). Before deleting anything, list what is in it and remove only the files the session made itself, by their exact paths, never a whole folder with `rm -r`; anything else in there belongs to the owner or another session, so ask first. Untracked files are not in git, and once deleted they are gone for good.
- Testing with several accounts (web, `?testProfile=lena`, test login on previews and the `dev` alias): see `docs/test-accounts.md`.

## Design

### What RecipeBuddy is (and isn't)

Every design is tested against this first. A design that would fit any app equally well is the generic answer, not ours.

- **A cookbook of your own, not a tool for tracking.** It's for the recipes you love and the people you cook them with: a partner, family, a flat. It is not a diet, fitness or productivity app; nothing in it counts, scores or nudges the person.
- **Cosy and warm, like a well-used cookbook in the kitchen.** It reads like a friend who cooks: plain sentences rather than dashboards, numbers only where cooking needs them (amounts, times, servings).
- **At the stove.** It is used with messy hands, from a distance, while cooking and while shopping. What matters there comes first; everything else stays quiet or one tap away.
- **Shared.** Recipes, notes and the grocery list belong to the people who cook together, and the app shows that warmly, never as an admin panel.

### Standing principles (for everything, every time)

These hold for every change, whether it is asked for or not:

- **Clear, polished aesthetics.** Every screen looks finished: calm, consistent spacing, the type scale and colors of the theme, nothing approximate. Polish is part of the change, not a later step.
- **Only the kit's components.** Build every screen from `src/components/ui/` and `src/components/recipe/`. Never build a new component or a local look-alike without asking the owner first (show a mockup); extend an existing one with a prop where it almost fits, and say so.
- **Slick, sometimes playful.** Interactions feel quick and direct (the main action of a thing is the obvious one, e.g. a grocery row ticks when pressed), with small moments of delight where they say something.
- **Deliberate animation.** Fewer, chosen animations, not motion everywhere. Trying the grocery list without its own layout motion showed it: much of it stuttered, distracted or cost too much on a mid-range phone, and the page felt smoother without it. So motion has to earn its place: it explains something a person would otherwise miss (a check is drawn, something arrives from where it comes), it runs smoothly on a mid-range Android phone (not just a computer), and it never moves what is under the person's finger or makes them wait. Layout motion (rooms opening, pages gliding, bars sliding) is the first to question; a component's own small motion (a tick, a switch) is usually fine. No colored washes or highlights fading out, and always jumping to its end with reduced motion. Propose new animations before adding them, and say why each one is worth it.
- **Our own, not the common answer.** The first idea for a feature is usually the one every app (and every AI) comes up with: number tiles, a card grid, a dashboard. Before settling on a design, ask what the feature means in RecipeBuddy (see "What RecipeBuddy is" above) and whether it could live in something the app already has (the ingredient list, a step, a sentence) rather than a new screen or panel.
- **Three directions before one.** For a new feature or screen, the mockup shows two or three deliberately different directions side by side, one of them named as the generic answer, with a recommendation. The owner chooses; only then is it refined.
- **Same rules, different references.** Apps known for great design (see below) are references for how things behave. For how a feature looks and what shape it takes, also look outside apps: printed cookbooks, handwritten recipe cards, menus, food packaging, kitchen tools. Say which references a design draws on.
- **One way to do a thing on a page.** An empty state never repeats an action the page already has (its add button, the docked line): it says what is missing and leaves the doing to the page's own control. It has a button only for what nothing else on the page does ("Try again", "Open collection", "Show recipes").
- **The same everywhere.** iOS, Android and the web look and behave alike, focus included: a focused text field has the accent frame with the soft ring around it on every platform (`FocusHalo` on iOS and Android, CSS on the web).


The look was chosen in December 2026 in the look playground (https://claude.ai/artifact/DANXGk87uSiA1i5HAuarxa, real app screens with every theme value live): light and calm, silver white (white cards on a pale grey page) with eucalyptus, blueberry and honey, DM Sans for headings and IBM Plex Sans for body text. It replaced direction A (round, earthy, cosy: Playfair Display and Source Sans 3, terracotta, mustard and olive green on cream; drafts: https://claude.ai/artifact/58xDWSBuGRCD89G63bMtbk). Colors, fonts, text styles, spacing, radii and the shared `controlHeight` of inputs and buttons live in `src/theme.ts`. Icons are Gravity UI's (soft and round, clearly heavier than the Solar icons they replaced in December 2026), exactly as Gravity draws them (lines 1.5 wide in a 16-unit box, never thickened), copied into `src/components/ui/icons.tsx` (no icon package) and imported only from there; copy a new one from the same set. What the set doesn't have we draw ourselves in its style (the same box, round lines 1.5 wide; approved in `docs/mocks/icons.html`, marked "Ours" in the file): show a new one to the owner first. Where an icon has to be filled (the selected tab, a rated star), it is the set's filled version, or ours made the way Gravity fills its folder: the same outer shape solid, the lines inside it cut out. Their license (MIT, YANDEX LLC) requires its notice to be kept: the copyright at the top of `icons.tsx`, and the row with its link on the Credits screen (`/credits`, from Settings › About › Credits; it also lists the fonts, and anything credited later goes there): never remove them. Don't mix in other icon sets, and don't fake a weight by adding an outline. The app's own icon (iOS, Android's adaptive, themed and notification icons, the favicon) is the empty overview's drawing (`ChefHatDrawing`): our own chef hat with a quiet, happy face, not from the icon set, in white lines on eucalyptus with the drawing's honey shape set down and right, optically centred (approved in `docs/mocks/app-icon.html`; a change to it needs a new native build). Where it is big (iOS, Android's launcher and themed icons) it has the drawing's lines and face; where it is icon-sized (the notification icon, the favicon) lines 1.5 of 24 and a bigger face; the honey is left out where the system draws one shape in its own color. `npm run icons` (`scripts/icons.mjs`) draws it into `assets/`; change the drawing there, never the PNGs by hand. Inside the app the same hat is `ChefHatFaceIcon` (lines only, 2 of 24 with the face 1.4 and bigger than the drawing's, never the honey), where the hat stands for the app itself: the cooking-mode switch. The empty states have the app's own drawings (`src/components/ui/drawings.tsx`, approved in `docs/mocks/empty-states.html`): drawn for RecipeBuddy with round lines, with one or two flat shapes of paprika or honey set a little down and right of the line, like a two-color print; draw a new one the same way, never take one from another set.

Each color has one job, so it reads the same everywhere:

- **Eucalyptus (`accent`) is interaction**: buttons, links, the focus ring, an icon that can be pressed. Never for a state or for information.
- **Cherry (`danger`) is destruction and errors**: Delete and other actions that end something (`Button destructive`, `ListRow destructive`, a destructive menu entry), an error at its input. A red with a little blue in it, so it sits with the blueberry.
- **Blueberry (`green`, the key keeps its old name) is selection and done**: a ticked mark (`CheckRow`), a chosen chip, the chosen radio, the toast's check.
- **Plum (`filled`) is what RecipeBuddy filled in, changed or estimated itself** (AI): `FilledMark`, marked fields, the hat on the fill notice. Never a status ("Not checked yet", "Imported from …") or anything else.
- **Honey (`mustard`, the key keeps its old name) is the person's star rating, the grocery count and the timer ring.**
- **Paprika (`paprika`) is the app's drawings**, together with honey: never on something to press, a tick, an error or text.
- Everything else is the white and light grey neutrals; hover and pressed are darker grey, never a color. Every page is a sheet in the page's light grey (`background`) on a slightly darker frame (`frame`, under the status bar, in the bars and around what introduces a recipe; `docs/design/layout.md`).

Fonts are loaded at runtime with `useFonts` in `src/app/_layout.tsx` (`src/fontFiles.ts`: one file per weight from `@expo-google-fonts/*`; the web has smaller files of its own, `src/fontFiles.web.ts`, made by `scripts/web-fonts.py`), not through the `expo-font` config plugin, so the native fingerprint stays the same. Each weight is its own `fontFamily` (see `fonts` in the theme); never combine it with `fontWeight`.

### UI kit and catalog

**Always build UI from the kit. This is a hard rule.**

1. Before writing any UI, look at `src/components/ui/index.ts` and the catalog (`/dev/components`). Use what exists, as it is.
2. Never recreate a component that exists (a button, a text field, a chip, a row) and never restyle one locally. If an existing component almost fits, add a prop to it.
3. If nothing fits, add the component to the kit and to the catalog first (in all its variants and states, with its texts in both languages), then use it.
4. Raw `Pressable`, `TextInput`, `Text`, `Modal`, `Switch` and the `Touchable*` components from `react-native` may only be used inside `src/components/ui/`. ESLint enforces this (`eslint.config.js`), so `npm run lint` fails otherwise.
5. No color, font, radius or spacing literals outside `src/theme.ts` and the kit.
6. A pull request description lists the components it added or changed.
7. The screen atlas (`src/lib/atlas/screens.ts`) grows with the app, in the same pull request: a new screen gets an entry with its states, and a change that adds a state that changes a screen's layout (an empty state, an error, a busy state, a new sheet, a new variant of a page) adds it there too, through a knob (`src/lib/knobs.ts`) if it only comes and goes; new kinds of recipe data the screens show go into the made-up recipes (`src/lib/atlas/fixtures.ts`). `npm test` catches a missing screen, but not a missing state, so check this by hand. The pull request description lists the atlas states it added or changed.

How the kit's building blocks behave (sizes, hover, `Toggle`, `CheckRow`, focus, the catalog and the atlas) is in `docs/design/kit-catalog-atlas.md`; page layout (widths, titles, tab bar, the add button) in `docs/design/layout.md`; the recipe form in `docs/design/recipe-form.md`; motion in `docs/design/motion.md`. Read the one that applies before building UI.

- Before designing an interaction or a screen, look at how apps known for outstanding design and interactions solve it (Things 3, Linear, Apple's own apps, Airbnb and the like, on Mobbin) before the common run of apps, and say which ones the design follows. They guide how it behaves, not what it looks like: copying their look is how apps end up alike (see "Same rules, different references" above).
- A new or changed building block goes into the kit and the catalog first, then into the screen. Before a new screen, show a mockup and wait for an OK. Mockups (of screens, components or animations) are always plain, self-contained HTML pages in the app's look, published as an artifact; never a design canvas.

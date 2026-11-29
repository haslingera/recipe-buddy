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
- Local data: `expo-sqlite` on iOS and Android, IndexedDB via Dexie on the web (SQLite's browser storage locks the database to a single tab)
- IDs: UUIDs via `expo-crypto`
- Later: Supabase (auth, sync, sharing), import through an Edge Function

## Data model

One recipe (`src/types/recipe.ts`). Screens only talk to `useRecipeRepository()` from `src/db` (interface in `src/db/repository.ts`), never to a database directly. Two implementations sit behind it:

- `src/db/index.tsx`: SQLite for iOS and Android (`recipes.ts`, `migrations.ts`)
- `src/db/index.web.tsx`: IndexedDB for the web; other open tabs are notified of changes via `BroadcastChannel`

Any change to the data model must be made in both implementations. Fields of a recipe:

- `id` (UUID), `title`, `description`, `servings`, `prepTime`, `cookTime` (minutes)
- `ingredients[]`: `{ id, amount, unit, name, group? }`, structured so that scaling servings works later. `id` is stable within the recipe; `unit` is a key from `src/lib/units.ts` for a known unit (shown in the active language and in the plural for an amount above one, never converted) or the text as typed
- `steps[]`: `{ text, ingredients? }`. `ingredients` links a step to the ingredients it uses (`{ ingredientId, amount? }`, amount = the part used in this step, missing = all of it), so cooking mode can show what to take for each step. Not filled in by the form yet
- `imagePath`, `sourceNote`, `sourceUrl`, `tags[]`. `imagePath` is the key of the cover photo (always 4:3): a JPEG file name in the app's documents folder (`photos/`) on iOS and Android (`src/db/photos.ts`), the id of a record in the `images` store (Dexie `version(2)`) on the web. Photos are stored and loaded only through the repository (`savePhoto`, `photoUrl`; `usePhotoUri` in `src/db/usePhotoUri.ts` for screens), and `update` / `remove` delete a photo that is replaced or whose recipe is gone
- `createdAt`, `updatedAt` (ISO strings) on every record, so sync can be added later without a rebuild

In SQLite, lists (`ingredients`, `steps`, `tags`) are JSON columns in the row; schema changes only through new migrations in `src/db/migrations.ts` (`PRAGMA user_version`). In IndexedDB, recipes are stored as whole objects; index changes need a new `version()` in `index.web.tsx`.

## Phases

1. **Foundation** (current): overview, an add button beside its title leading to a choice (link, photo, write it yourself), manual form, recipe detail, local storage, a cover photo per recipe (camera or gallery, fixed 4:3 ratio), and the motion foundation in the UI kit (animations, haptics, image component with fade-in, transitions)
2. Cooking mode: step by step, large type, screen stays on, tick off ingredients
3. Import from a link: schema.org/Recipe (JSON-LD), LLM as fallback, always a draft to review first
4. Import from a photo: camera or gallery, vision model, the same review screen
5. Comfort: search, tags, scaling servings, shopping list, optional metric/imperial view of units (only what converts exactly: volume to ml, oz/lb to g; never cups of solids to grams)
6. Account and sync
7. Sharing with partner and friends

Rule: only build the current phase, don't get ahead of it.

Cover photos: `src/lib/photoPicker.ts` (iOS and Android: `expo-image-picker`, whose editor crops to 4:3) and `photoPicker.web.ts` (file picker, or the camera on a phone; centered crop to 4:3 and at most 1600px wide, as JPEG). `CoverPhotoField` (recipe form) builds on the kit's `PhotoField`, `Photo` and `Sheet`; a picked photo is only stored when the recipe is saved. In the form the photo is only cropped to fit, so it does not have to be 4:3: on a phone the field is a low full-width banner (`photoBannerHeight` in `src/theme.ts`), from 900px window width it sits left of the basics, 280px wide and as tall as they are (`fill`). The overview is a grid from 640px window width (2 columns, 3 from 1000px) so a photo never fills a very wide row.

Motion in the UI kit: durations in `motion` (`src/theme.ts`); `Appear` (content fades in and by default rises a little, again whenever `replay` changes) and `useReduceMotion`, which makes animations jump to their end when the device asks for reduced motion; `Photo` fades in through `expo-image`; `haptics` (`src/components/ui/haptics.ts`, nothing on the web) is built into the kit's buttons, chips and steppers, and used when a recipe is saved or about to be deleted. Screen transitions are the native stack's own; the web has none, so `Screen` fades in there (`motion.fast`, no movement), also on return (`useScreenVisit`). Use motion sparingly and only where it says something: movement is for things that arrive (the overview's cards coming in one after the other, on every return; sheets), never for a whole page or for blocks that were already there. Fields, rows and the hints under them come and go through `Presence`: the room opens and the item grows into it from its bottom left corner, as if out of the add button below, and removing fades it while its room closes (no shrinking on the way out); a field that replaces its add button takes the room at once (`inPlace`), and hints and spacers only fade (`plain`). Every room uses the same time and curve (under 200ms, no bounce, no sliding), so changes that happen together add up to one smooth move: therefore never switch a margin or gap on and off around such a list, put the space inside an item. A `TextField` note animates by itself. Typing on into the next entry looks the same in both lists: the finished entry just stays where it was typed (`still`), and the new field pops up under it (no sliding of the old one; steps can be several lines). A leaving item is clipped above and below, so what closes in doesn't slide across it; an arriving one never is. A leaving row without a box of its own gets one (`leavingBox`), so rows and fields go the same way. The space between items belongs inside each item so it moves along. A change of state transforms what is there instead of fading a second layer over it, like the photo field's drag-over: its one circle lifts, grows and turns accent, the icons pass each other inside it, and the label rises into the room below. Propose a new animation before adding it.

Polish is not a phase of its own but runs through all of them: motion, imagery and micro-interactions live in the UI kit, so every screen of every phase is built at full visual quality from the start rather than polished afterwards. This counts as quality of the current phase, not as getting ahead.

## Workflow

- Work happens on branches with pull requests against `main`, including from cloud sessions on the phone.
- Every pull request gets a web preview on EAS Hosting, and `main` is published as the production web version, both through `.github/workflows/web-deploy.yml` (GitHub Actions: `expo export` then `eas deploy`, needs the repository secret `EXPO_TOKEN`). It runs on GitHub's runners on purpose, so it uses no Expo CI/CD minutes. The preview link is posted as a PR comment.
- Android test app: **never build a new Android app (APK) unless the owner explicitly asks for it in that conversation.** Builds run only manually via `.eas/workflows/android-build.yml` (`npx eas-cli@latest workflow:run .eas/workflows/android-build.yml`) or `eas build -p android --profile preview`. Every push to `main` runs `.github/workflows/android-update.yml` (GitHub Actions, needs the repository secret `EXPO_TOKEN`; no Expo CI/CD minutes), which only sends an over-the-air update on the `preview` channel, and only if an installed APK has the same native fingerprint. If a change touches the native side (new native library, app.json plugin changes), say so and ask whether a new build is wanted; the free plan has 15 Android builds a month.
- Screenshots: `screenshots/` holds every page at 390, 768 and 1280 px (phone, tablet, desktop: either side of the 900px form breakpoint) (`README.md` there is the contact sheet; pages and widths in `scripts/gallery/pages.mjs`, seed recipes in `fixtures.mjs`). They are the accepted look of the web app. `.github/workflows/screenshots.yml` renders them on every pull request and commits the changed ones to the PR branch, so "Files changed" shows before and after (2-up, swipe, onion skin); merging accepts them. **Never render or commit them locally** (fonts differ, so every image would change): `npm run screenshots` writes to the gitignored `.screenshots-local/` for a quick look. Pull the CI commit before pushing again. Add new screens to `pages.mjs`. Web only; native looks are checked by hand.
- Before every commit: `npx tsc --noEmit` and `npm run lint`.

## Design

Drafts: https://claude.ai/artifact/58xDWSBuGRCD89G63bMtbk. **Direction A** is decided: round, earthy, cosy (Playfair Display for headings and Source Sans 3 for body text, which replaced the draft's Fraunces and DM Sans; terracotta, mustard and olive green on cream). Direction B is not pursued. Colors, fonts, text styles, spacing, radii and the shared `controlHeight` of inputs and buttons live in `src/theme.ts`. Icons are Solar in its linear style (round and soft) with lines 1.9 wide, copied into `src/components/ui/icons.tsx` (no icon package) and imported only from there; copy a new one from the same set and style. Their license (CC BY 4.0, 480 Design) requires the credit on the settings screen: never remove it. Don't mix in other icon sets, and don't fake a weight by adding an outline.

Fonts are loaded at runtime with `useFonts` in `src/app/_layout.tsx` (`@expo-google-fonts/*`), not through the `expo-font` config plugin, so the native fingerprint stays the same. Each weight is its own `fontFamily` (see `fonts` in the theme); never combine it with `fontWeight`.

### UI kit and catalog

**Always build UI from the kit. This is a hard rule.**

1. Before writing any UI, look at `src/components/ui/index.ts` and the catalog (`/dev/components`). Use what exists, as it is.
2. Never recreate a component that exists (a button, a text field, a chip, a row) and never restyle one locally. If an existing component almost fits, add a prop to it.
3. If nothing fits, add the component to the kit and to the catalog first (in all its variants and states, with its texts in both languages), then use it.
4. Raw `Pressable`, `TextInput`, `Text`, `Modal`, `Switch` and the `Touchable*` components from `react-native` may only be used inside `src/components/ui/`. ESLint enforces this (`eslint.config.js`), so `npm run lint` fails otherwise.
5. No color, font, radius or spacing literals outside `src/theme.ts` and the kit.
6. A pull request description lists the components it added or changed.

- Screens are built from the UI kit in `src/components/ui/` (generic building blocks) and `src/components/recipe/` (recipe-specific pieces). Screens hold almost no styles of their own; text always goes through `Text` with a `variant`.
- The component catalog at `/dev/components` (Settings › Components) shows every component in all its variants and states. It is how the owner reviews UI in PR previews.
- `Button`, `IconButton` and `Tappable` come in two sizes: default (`controlHeight`, 48px) and `small` for dense lists (36px on every device, with a larger invisible touch area on phones, see `controlMetrics`); controls never look different on mobile and desktop. An `IconButton` is always as tall as a `Button` of the same size.
- Hover is a darker beige (`hoverFill`), pressed a darker one still (`pressedFill`); nothing gets lighter. Never hard-code a hover color; use `fillStyle` (or `useFills()`) from `src/components/ui/surface.ts`. A control at the end of a row that is filled while hovered (`SurfaceContext` "filled", set by `IngredientRow` for its trailing part) takes the pressed fill for its own hover, or it would not show.
- Buttons in `headerLeft` / `headerRight` go inside `HeaderActions`, which gives the header the content's side padding (`pagePadding`, 20px) on the web. On the web the back button is our `IconButton` (set in `src/app/_layout.tsx`), on every screen except the list; a page opened directly has nothing to go back to, so it leads to the list. iOS and Android keep their native one.
- On the web the document itself never scrolls (`WebStyles.web.tsx`), and the viewport meta gets `interactive-widget=resizes-content`, so a phone's keyboard shrinks the page instead of adding a second scrollbar. Keyboard focus on the web is an accent ring defined in `src/components/WebStyles.web.tsx`. Pressables inside a clipping frame (list rows, menu items) spread `insetFocusRing` so the ring is drawn inside them.
- Every page has the same width: `Screen` and the overview limit their content to a centered column of `pageWidth` (960px, `src/theme.ts`), and a page's scroll view spreads `pageScroll`, which keeps the scrollbar's room free on the web where the content is centered (windows from 984px; narrower, it would push the content off the line of the back button). So the content's edges and the page title are in the same place on every page; never give a page its own width. The recipe form starts with the cover photo and the basics (title, prep and cook time side by side; description and source are added with buttons). Servings sit right after the ingredients heading ("for 2 servings" with a small stepper, `ServingsControl`), since the amounts are for that many. From 900px window width the whole form is one twelve-column grid (`Grid` and `GridCell` in the kit: a CSS grid on the web, the same layout in flexbox on iOS and Android, which have no CSS grid): the title with prep and cook time side by side below it (6 columns) sits left of the photo (6, `stretch`, as tall as that block); the description and the source (and the buttons that add them) span all 12; the ingredients and the preparation (side by side, headings on one line) and the Save button 6 each. The gap between the two halves is wider than the others (`middleGap`, 32px instead of 16px), in every row. The empty photo field shows only an icon. On the web an image file can be dropped on it. Everything sits on one left edge: the header icon, headings, labels and the circle of `AddButton`. A step has no label above it: its number sits inside the field at the left (`TextField leading`, no circle), so the first step starts level with the ingredient line beside it; "Step 1" is the field's accessible name. The ingredient rows are separated by hairlines (`Divider` with `tight`); the blocks of the form have only space between them, 32px before, between and after the two lists (before and after them where they sit side by side).
- In the form, Enter moves on: title, prep, cook, servings (arrow keys change the number), then the ingredient line opens. Description and source stay once opened with their add button, even if left empty. An empty ingredient line or step goes away when the focus leaves it; only the hint under one with text follows the focus. On the way to a button (`focusMovesToButton`) whatever would move the page waits for the click (`afterClick`, both in `src/components/ui/interaction.ts`), and is skipped if that click put the focus back. Empty inputs are dropped when saving. The Save button is only as wide as its content (`Button fit`). In the ingredients and steps Enter adds the next entry; Enter on an empty line means the list is done and moves on (ingredients to the first step, steps to the Save button); Backspace on an empty ingredient line goes back into the ingredient before it, like in the steps: its row becomes a text field where it is and the empty line leaves below (clearing it removes it); Backspace in an empty step (not the first) removes it and moves to the end of the step before; Shift+Enter starts a new line in a step (web); Cmd/Ctrl+Enter saves. An ingredient row is one button that turns into its text line again to edit it (`rowEditor` in `IngredientEditor.tsx`; `IngredientSheet` is kept and can be switched back on there); its remove icon sits at the end of the row; with a mouse it only shows while the row is hovered or has keyboard focus (`hoverGroup.reveal`), on touch it always shows. The remove icon inside a step's field behaves the same; the only step has none. Text inputs opt out of password managers (`noAutofill` in the kit, one attribute per manager); a field that should be offered for autofill, like a login in phase 6, has to opt back in. `TextField numeric` takes digits only. Unit chips only show on touch devices, and anything about a keyboard (Enter hints, shortcuts) never does (`useHasTouch`, which follows the browser when it switches). Ingredients are typed as one line ("2 tbsp olive oil"); `parseIngredientLine` in `src/lib/ingredient.ts` takes the unit only from the table of known units and only after an amount, everything else stays in the name.
- The overview, the add page and the recipe form show their title large in the content (`PageHeader`, first in the content, with the page's add action at the right end of its line, as an `AddButton` like the ones in the form; the overview also has its settings button there, `secondary`, so its navigation bar stays empty and the title sits level with every other page's), and the navigation bar above them has none (`headerTitle` in `src/app/_layout.tsx`). There is no floating action button: adding a recipe is not something needed all the time. An empty overview shows `EmptyState` straight on the page background (no box), with the one add button in it; the header's add action only appears once there are recipes.
- The overview's cards are a masonry layout (`Masonry` in the kit: each card goes into the shortest column, by an estimated height from `estimateRecipeCardHeight`), so cards with and without photos leave no gaps. It draws every card; if the collection grows large enough to feel slow, it needs virtualization.
- An error about one input shows beside its label (`TextField error`: accent frame too), never under it or at the Save button, so nothing moves; saving then puts the cursor in that input, and typing clears it. So far that is the missing title; errors with no input of their own stay under the Save button.
- A labelled control is wrapped in `Field` (label, optional hint, then the control and any message under it, all `labelGap` = 6px apart); never build a label row by hand. Fields side by side are `spacing.l` apart, like the grid's columns, and every button has the same side padding per size.
- A new or changed building block goes into the kit and the catalog first, then into the screen. Before a new screen, show a mockup and wait for an OK.

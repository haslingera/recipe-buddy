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

1. **Foundation** (current): overview, plus button with a choice (link, photo, write it yourself), manual form, recipe detail, local storage, a cover photo per recipe (camera or gallery, fixed 4:3 ratio), and the motion foundation in the UI kit (animations, haptics, image component with fade-in, transitions)
2. Cooking mode: step by step, large type, screen stays on, tick off ingredients
3. Import from a link: schema.org/Recipe (JSON-LD), LLM as fallback, always a draft to review first
4. Import from a photo: camera or gallery, vision model, the same review screen
5. Comfort: search, tags, scaling servings, shopping list, optional metric/imperial view of units (only what converts exactly: volume to ml, oz/lb to g; never cups of solids to grams)
6. Account and sync
7. Sharing with partner and friends

Rule: only build the current phase, don't get ahead of it.

Cover photos: `src/lib/photoPicker.ts` (iOS and Android: `expo-image-picker`, whose editor crops to 4:3) and `photoPicker.web.ts` (file picker, or the camera on a phone; centered crop to 4:3 and at most 1600px wide, as JPEG). `CoverPhotoField` (recipe form) builds on the kit's `PhotoField`, `Photo` and `Sheet`; a picked photo is only stored when the recipe is saved. In the form the photo is only cropped to fit, so it does not have to be 4:3: on a phone the field is a low full-width banner (`photoBannerHeight` in `src/theme.ts`), from 900px window width it sits left of the basics, 280px wide and as tall as they are (`fill`). The overview is a grid from 640px window width (2 columns, 3 from 1000px) so a photo never fills a very wide row.

Motion in the UI kit: durations in `motion` (`src/theme.ts`); `Appear` (content rises and fades in once; list cards, sheets) and `useReduceMotion`, which makes animations jump to their end when the device asks for reduced motion; `Photo` fades in through `expo-image`; `haptics` (`src/components/ui/haptics.ts`, nothing on the web) is built into the kit's buttons, chips and steppers, and used when a recipe is saved or about to be deleted. Screen transitions are the native stack's own.

Polish is not a phase of its own but runs through all of them: motion, imagery and micro-interactions live in the UI kit, so every screen of every phase is built at full visual quality from the start rather than polished afterwards. This counts as quality of the current phase, not as getting ahead.

## Workflow

- Work happens on branches with pull requests against `main`, including from cloud sessions on the phone.
- Every pull request gets a web preview on EAS Hosting, and `main` is published as the production web version, both through `.github/workflows/web-deploy.yml` (GitHub Actions: `expo export` then `eas deploy`, needs the repository secret `EXPO_TOKEN`). It runs on GitHub's runners on purpose, so it uses no Expo CI/CD minutes. The preview link is posted as a PR comment.
- Android test app: **never build a new Android app (APK) unless the owner explicitly asks for it in that conversation.** Builds run only manually via `.eas/workflows/android-build.yml` (`npx eas-cli@latest workflow:run .eas/workflows/android-build.yml`) or `eas build -p android --profile preview`. Every push to `main` runs `.github/workflows/android-update.yml` (GitHub Actions, needs the repository secret `EXPO_TOKEN`; no Expo CI/CD minutes), which only sends an over-the-air update on the `preview` channel, and only if an installed APK has the same native fingerprint. If a change touches the native side (new native library, app.json plugin changes), say so and ask whether a new build is wanted; the free plan has 15 Android builds a month.
- Screenshots: `screenshots/` holds every page at 390, 768 and 1280 px (phone, tablet, desktop: either side of the 900px form breakpoint) (`README.md` there is the contact sheet; pages and widths in `scripts/gallery/pages.mjs`, seed recipes in `fixtures.mjs`). They are the accepted look of the web app. `.github/workflows/screenshots.yml` renders them on every pull request and commits the changed ones to the PR branch, so "Files changed" shows before and after (2-up, swipe, onion skin); merging accepts them. **Never render or commit them locally** (fonts differ, so every image would change): `npm run screenshots` writes to the gitignored `.screenshots-local/` for a quick look. Pull the CI commit before pushing again. Add new screens to `pages.mjs`. Web only; native looks are checked by hand.
- Before every commit: `npx tsc --noEmit` and `npm run lint`.

## Design

Drafts: https://claude.ai/artifact/58xDWSBuGRCD89G63bMtbk. **Direction A** is decided: round, earthy, cosy (Fraunces for headings, DM Sans for body text, terracotta, mustard and olive green on cream). Direction B is not pursued. Colors, fonts, text styles, spacing, radii and the shared `controlHeight` of inputs and buttons live in `src/theme.ts`. Icons come from `lucide-react-native` (round strokes, fits direction A); don't mix in other icon sets.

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
- Keyboard focus on the web is an accent ring defined in `src/components/WebStyles.web.tsx`. Pressables inside a clipping frame (list rows, menu items) spread `insetFocusRing` so the ring is drawn inside them.
- `Screen` limits its content to a centered column (720px by default, `maxWidth` to change it) so nothing stretches across a wide window. The recipe form starts with the cover photo and the basics (title, servings, prep and cook time; description and source are added with buttons); from 900px window width the photo sits left of the basics, which are the title on its own line, servings, prep and cook below it, and the buttons, and the ingredients and the preparation sit side by side below it, with their headings on one line. Everything sits on one left edge: the header icon, headings, labels and the circle of `AddButton`. Steps are labelled "Step 1", "Step 2" (no number circles); the label sits above the field with the same gap as every other label, the remove icon beside the field. The ingredient rows are separated by hairlines (`Divider` with `tight`); the blocks of the form are not, only space.
- In the form, Enter moves on: title, servings (arrow keys change the number), prep, cook, then the ingredient line opens. An empty step or ingredient line goes away when the focus leaves it, unless the focus moves to a button (`focusMovesToButton` in `src/components/ui/interaction.ts`), because removing it would move the page before the click on that button arrives. In the ingredients and steps Enter adds the next entry; Enter on an empty line means the list is done and moves on (ingredients to the first step, steps to the Save button); Shift+Enter starts a new line in a step (web); Cmd/Ctrl+Enter saves. An ingredient row is one button that opens a sheet to edit it; its remove icon sits at the end of the row. Text inputs opt out of password managers (`noAutofill` in the kit, one attribute per manager); a field that should be offered for autofill, like a login in phase 6, has to opt back in. `TextField numeric` takes digits only. Unit chips only show on touch devices (`hasTouch`). Ingredients are typed as one line ("2 tbsp olive oil"); `parseIngredientLine` in `src/lib/ingredient.ts` takes the unit only from the table of known units and only after an amount, everything else stays in the name.
- A new or changed building block goes into the kit and the catalog first, then into the screen. Before a new screen, show a mockup and wait for an OK.

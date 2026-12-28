# How to test

## Before every commit

```bash
npx tsc --noEmit
npm run lint
npm test
```

`npm test` runs the pure logic (`scripts/recipeImport.test.mjs`: importers, grocery rows, tabs and more). It also fails
when a route in `src/app` is missing from the screen atlas.

## Before a pull request is done

```bash
npm run e2e
```

The flow tests (`e2e/*.spec.ts`, Playwright) click through what a person does in a real browser, at phone (390px, touch)
and computer (1280px) width: writing a recipe, servings and ticks that survive a reload, cooking mode and a timer, notes,
editing with the unsaved-changes question, deleting, the grocery list, search, the tabs and cookbooks. Each test starts
on an empty device, signed out, and fails on any error the page logs. They start their own web app on port 8090 (no
file watching), and results go to the system's temp folder. With `E2E_BUILD=1` they run against the built web app instead
(`expo export`, then `expo serve`), which is faster when a dev server compiling each page on its first visit makes
tests time out. A new or changed flow gets its test in the same pull
request. They run on the computer before a pull request is called done (about 2 minutes), and GitHub runs them with the
typecheck, lint and unit tests on every pull request (`.github/workflows/checks.yml`); a failed run keeps the report as
an artifact. In CI they run against the built web app (`E2E_BUILD=1`). Both test jobs keep Playwright's Chromium in the Actions cache per Playwright
version, so only a version update downloads it again; its system libraries still come from apt on each run.

Locally the first time: `npx playwright install chromium` (cloud sessions have it already).

There are no automated Android tests: Android is tried on the phone from the pull request's "check on Android" list
(`docs/android.md`).

## Sync and sharing: two people on the preview

`e2e/shared/*.spec.ts` (config `playwright.shared.config.ts`) tries what only two people can: A invites B with the
link and B joins, a recipe A writes shows up for B, B renames it and A sees the new title, B puts its ingredients on
the shared grocery list and A ticks one off, which B sees. It runs on each pull request's preview right after it is
deployed (`.github/workflows/web-deploy.yml`, job "Flow tests with two people"), as the preview has test login. Each run signs in two throwaway test users of its own (`ci-<run>-a@recipe-buddy.test`, `-b`), so runs never meet, and
deletes them at the end (`/test-login` with `remove`). By hand against any preview with test login:
`E2E_TEST_LOGIN_KEY=<key> E2E_BASE_URL=https://recipe-buddy--<id>.expo.app npx playwright test -c playwright.shared.config.ts`. A change to
sync, sharing or the grocery list adds to it in the same pull request.

## Looking at the UI

Three tools let Claude (or you) see the web app instead of guessing; see `.claude/skills/verify-ui/SKILL.md`:

- `npm run ui:shoot -- --states recipe.full,groceries --out <folder>`: any state of the screen atlas at 390, 768 and
  1280px, with a sheet per state and a report of console errors and anything sticking out of the window.
- `npm run ui:compare -- --mock docs/mocks/<feature>.html --select '#list-390' --state groceries.list --out <folder>`:
  the approved mock and the app side by side, with their difference.
- `npm run ui:motion -- --state recipe.full --do 'click=role=switch[name="Cooking mode"]' --out <folder>`: an
  interaction recorded frame by frame (a filmstrip with times, a video) and every layout shift the browser saw.
- `npm run ui:diff -- --before <folder> --after <folder> --out <folder>`: two `ui:shoot` folders compared, listing
  which states look different, with before | after | difference for each.
- `npm run ui:perf -- --out <folder>`: how smoothly the web app animates on a slow phone. It plays the heavy
  interactions (`scroll`, `navbar`, `tick`, `fold`, `add`, and switching tabs: `tabs` opens a tab for the first time,
  `tabsAgain` comes back to one; `sheetNew` and `sheetPick` open and close a sheet;
  `cook` switches cooking mode; `ingredient` ticks off a recipe's ingredients; `timerUp` leaves a timer that is up alone) on a production build with the CPU 4× slower, and reports the
  frames shown on time, the missed frames and the main thread's script, style and layout time, as the median of 3 runs.
  Keep the first run's `results.json` and pass it as `--against` to a later run to see each change; `--dist` reuses the
  build an earlier run exported. Headless Chromium paints without a GPU, so it measures the main thread well and paint
  only roughly (`--dpr 2.6` paints at a phone's density); a change that is smoother here still gets a "check on Android".
  `--renders` counts instead of times (dev server): which components rendered in each scenario, where each update
  started and what started the biggest commits, to find what to fix before measuring the fix.
- `npm run ui:load -- --dist <folder>`: how fast the web app opens on a slow phone over a mobile connection, with 60
  and with 300 recipes, on a first visit and on a later one: when the first recipe is shown, when the page answers, and
  how much was sent (the median of 5 visits; `--runs 3` is quicker, `--profile <file>` keeps a CPU profile). It needs a
  build: `npx expo export --platform web --output-dir <folder>`. Run it on `main` and on the branch when a change adds a
  library or does something at the start.
- `npm run ui:mock-kit -- --out <folder>`: the component catalog copied out as static HTML and CSS, so a mock is
  built from the app's real components (`docs/mocks/README.md`).

When the web app these tools started stops answering, they start it again.

## The iPhone app in a simulator

The iPhone check (`.github/workflows/ios-check.yml`) builds the app for the iOS simulator on GitHub's Macs, opens it in
the states of the screen atlas and photographs each, in German and English, so iOS can be looked at without a phone.
Start it by hand (Actions › iPhone check › Run workflow, once the workflow is on `main`): name the screens or states as for
`ui:shoot`, or `all`. A branch that changes the check itself runs it as well. It takes about an hour for
everything (the build 20 minutes, then about 15 seconds a state) and needs no Apple account, no Expo build and no secrets.

The pictures are the run's artifacts (`iphone-en-1` and so on, kept 14 days), with a `results.*.json` that has the errors
the app logged. A run fails only when a state couldn't be opened or the app crashed; how the pictures look is for a
person or Claude to judge, next to the web's (`npm run ui:shoot -- --widths 402`). They are taken with reduced motion;
the states whose end depends on an animation are taken once more without it (`….moving.png`, listed in the script).

Its build is made with `EXPO_PUBLIC_IOS_CHECK=1` (`iosCheck` in `src/lib/devTools.ts`), which switches on what no other
build has: the state named by launch arguments (`src/lib/atlas/frame.ios.ts`), and a log and a way to scroll the page for
the script (`src/lib/atlas/check.ios.ts`, `scripts/ios/shoot.mjs`). Timers don't ask to send notifications there. It shows
layout, not feel: the camera, haptics, a timer ringing with the screen locked, gestures and how smoothly things move
still need an iPhone.

## On an iPhone, in Expo Go

Every push to `main` publishes the app for iOS to the update branch `expo-go` (`.github/workflows/ios-update.yml`), a few
minutes after the merge. No Apple account and no build are needed:

1. Install Expo Go from the App Store and sign in with an Expo account that can open the project.
2. Open `exp://u.expo.dev/124b033f-883f-48d7-97e4-a7ead509eea4?runtime-version=exposdk%3A58.0.0&channel-name=expo-go`.
   The link stays the same for every update of SDK 58; a new SDK changes the number in it. For a newer version, close
   Expo Go completely and open the link again.

It uses the production server, so a signed-in account has its real recipes. Missing there, as they need a build of our
own: the entry in the share menu, the app's icon, its own chime. A native library that Expo Go doesn't include breaks
the app there, so say so in the pull request that adds one.

## What changed on other screens

To see whether a change moved a screen it wasn't about, shoot the atlas on `main` and on the branch (`ui:shoot`) and
compare the two folders with `ui:diff` (above). Look at every difference and make sure it is the change the pull
request is about. Not run by default: only when the owner asks.

## Run the app

```bash
npx expo start --web --port 8081
```

Open http://localhost:8081. Test a phone by making the browser window narrow (under 640px) or with the browser's device
mode; the desktop layout starts at 640px and the two-column recipe page at 900px. Start it without `CI=1`, which turns
file watching off and serves stale code.

The dev server renders two pages on the server, a tab's and any other, and answers every page with one of them
(`scripts/devShell.js`, through `metro.config.js`): the server only writes the empty `OpeningPage` anyway, and rendering each page took about a second
and kept about 140 MB per page, until the server ran out of memory. When working on what the server renders, turn it off with
`DEV_RENDER_EVERY_PAGE=1`. A module that opens something as it loads (a channel, a timer, a listener) keeps every copy
of the app the server loads in memory, so open such things on first use (as `getDatabase()` in `src/db/index.web.tsx`).

iOS and Android run the same code with SQLite instead of IndexedDB. Check anything touching storage, the keyboard, or
the floating controls on a phone too (Android test app, installed from an EAS build; `main` updates it over the air).

## Where to look

- **Component catalog** (`/dev/components`, Settings › Components): every component in all its variants and states.
- **Screen atlas** (`/dev/screens`, Settings › Development › Screens, web only): every screen in its states at phone,
  tablet and computer width, with none, some or many recipes, and in German and English. Signed in, shared and two sets
  need test login (previews); elsewhere every frame shows the app signed out.
- **Dev panel** (⇧D on any page, web only): the page beside a panel of everything it can be switched to (its knobs:
  no photo, nutrition being worked out, a timer running …, several at once), the recipes, the width, the language and
  reduced motion, like a browser's developer tools. The line between drags, so the page is tried at every width.

All three show in local development, pull request previews and at `https://recipe-buddy--dev.expo.app`, not on production.
Every pull request gets a preview link as a comment.

## Several accounts (web)

`?testProfile=lena` makes a browser tab a device of its own: its own recipes, settings and session. Use one tab per
person, for example `/?testProfile=lena` and `/?testProfile=max`.

Details, resets and the test login key: `docs/test-accounts.md`.

Where test login is on (previews and the `dev` alias, never production), the tab signs itself in as
`<name>@recipe-buddy.test` with no code. Lena shares her recipes with Max, and Max also keeps his own apart, so he has
two sets. The atlas asks once per address for the test login key.

- `/test-invite?as=anna` gives a new user two recipes and opens Lena's invite link, to try joining.
- `?testProfile=lena&testReset=1` (when opening the address), or Settings › Development › Reset test profile, wipes the
  tab and makes the test world new. It takes about 15 seconds; reset Max's tab too, as Lena and Max share a world.

Without test login, sign in with an email code under Settings, or stay signed out: everything except sync and sharing
works without an account.

## What to click through

Try each at phone width and at about 1280px.

**Tab bar and add button**
- The four tabs switch pages; back from a tab leads to Recipes.
- "Add recipe", "Add cookbook" and "Add item" float bottom right above the bar and clear the last row when scrolled.
- The bar and button step aside while typing in a field on a touch device, and come back when it closes.
- Pages for one task (adding, the form, signing in) and pages opened by link have no bar.

**Grocery list**
- Recipe page: "Add to grocery list" opens the sheet with the servings shown, all ticked except what is already on the
  list. "Select all" shows a dash while only some are ticked. "Add N items" closes it and a toast confirms.
- The Grocery list tab badge counts rows still to buy.
- "Add item": type `500 g flour`, press Return, type `200 g flour`. It becomes one row, 700 g. The field stays open;
  Return on an empty field closes it.
- Suggestions under "Bought before" filter as you type. Tapping one after typing `2` adds it in the unit it was bought in.
- Ticking moves a row to "Ticked off" a moment after its check is drawn. Unticking brings it back. "Remove" deletes
  the ticked ones; the menu's "Clear all" asks first, "Clear recently ticked off" has Undo.
- The screen stays on while the list is open (check on a phone).

**Sync and sharing** (two tabs, Lena and Max, or two devices signed in to one account)
- Add an item as Lena: it appears for Max after a moment, with "Added by Lena" if it was typed in.
- Tick it as Max: it moves to "Ticked off" for Lena. Remove it as Lena: it disappears for Max.
- Signed out: items stay on the device; after signing in they join the list shown.
- Max has two sets: switching sets (title menu on the overview) shows that set's list.

**Other features** follow the same pattern: add or change something in one tab, check the other, and look at both
languages (Settings › Language) and both widths.

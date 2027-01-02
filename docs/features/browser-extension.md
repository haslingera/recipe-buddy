# The browser extension

A browser extension for Chrome and the browsers built on it (Edge, Brave, Opera, Arc) saves the recipe on the page you
are reading. Approved mock: `docs/mocks/browser-extension.html` (popup A, Add page line H2). It isn't in a store yet.

## Building and trying it

`npm run extension:build` writes the extension to `extension/dist` (not in git). It opens the production app; with
`-- --app https://recipe-buddy--<id>.expo.app` it opens a pull request's preview instead. To load it: `chrome://extensions`,
turn on Developer mode, then "Load unpacked" with that folder (or drop the folder on the page). After a new build,
press the reload arrow on its card there. `extension/package.json` has the version the stores show.

**The published build.** `haslingera/recipe-buddy-extension` holds the finished extension, to load in Chrome and update with
`git pull`. Every push to `main` builds it and commits it there when it came out different
(`.github/workflows/extension-publish.yml`, also startable by hand), so nothing is edited there except its README. The
workflow needs the repository secret `EXTENSION_DEPLOY_KEY`: the private half of an SSH key whose public half is a deploy key
with write access on `recipe-buddy-extension`.

## The extension

- **The popup is the app's own.** `src/components/extension/ExtensionPopup.tsx` builds its states (found, reading, none,
  blocked, and after Save saving, saved, local, failed, offline, limit) out of the kit, and `/dev/extension` shows them. The build (`scripts/extension/build.mjs`) opens that page in
  English and German and copies the markup, styles (with the animations they name) and fonts into `popup.html`, so a change to the kit reaches the
  extension with its next build. Its script (`extension/src/popup.ts`) fills in the recipe through the `popup:` test
  ids. What the app does with its own script is CSS at the end of the build: hover and pressed, the photo's fade.
- **One surface:** the photo to the sheet's edges, then on the same light grey the title with its site, a divider, and what
  you can do. No times: they are in the recipe. The title is DM Sans 500 (`popupTitle` in the theme), a step lighter than
  the app's titles; only `/dev/extension` loads that weight (`extensionFontFiles`), the app doesn't.
- Chrome draws the popup's window, and an extension can't round its corners. So the popup is a rounded sheet 8px inside the
  app's frame grey, like the app's pages, without a line round it
  (tried, and taken out by the owner). Its corners are 32: the app's 26 clashed with the button in the corner, and 40, parallel to it, looked too round.
  Its states change without a transition, and the offer goes at once: folding looked slow in a window that shrinks with it. Chrome gives it at most 600px of height, so its photo is 3:2 (213px high) rather than
  4:3, and the popup fits, also with a long title.
- **Nothing is bundled.** The scripts are the TypeScript files with their types taken out, next to the app's own
  readers they import (`jsonLd.ts` for the title and photo, `encodeHandoff`), as a store's reviewer can read them. So a file the
  extension imports must import by relative path, without `@/`, and nothing from npm.
- **What it reads** (`readPage` in `extension/src/readPage.ts`, run inside the page once the icon is pressed): recipe
  data without its reviews, the title, the pictures named for sharing, and the page's text without scripts, menus,
  form fields, editors or anything typed into them (a form's other content stays: some sites wrap the whole page in one).
  It goes to the app only when one of the two buttons is pressed. A post on Instagram or TikTok is read like any page then: the server uses
  the page sent along rather than its own way to a caption (`docs/features/import.md`).
- **Telling which pages have a recipe** is turned on once: a line under the sheet, on the frame, offers it ("Yes, please."), and once it is
  on the popup is only the recipe and its buttons. It is Chrome's permission for all sites, with no setting beside it. It is
  turned off with "Stop pointing out recipes" in the icon's own menu (right-click), which is there only while it
  is on (`contextMenus`, no warning at install). The service worker (`background.ts`) then looks for recipe data on each
  page that loads, with the popup's own reader so the two never disagree, and once more two seconds later for sites that
  add it with JavaScript. It fills the hat on the tab's icon with honey. Nothing it sees is kept or sent.
- The icons (`extension/icons`) are drawn by `npm run icons`: the app's icon as the favicon has it, and the hat's lines
  alone (`icon-outline`), which the toolbar shows until a recipe is found. The service worker's paths to them start with
  `/`: without it Chrome looks beside the script and finds nothing.
- The popup follows the browser's language, not the app's setting. Its texts are under `extension` in `translations.ts`.
- `e2e/extension-popup.spec.mjs` builds it from the app under test, loads it in Chromium and saves recipes with it.
  Chrome's own permission dialog, the icon's menu and the press on the toolbar icon can't be tested there: try them by hand.

## Saving without the form

**Save to RecipeBuddy** keeps the recipe while the person stays on the page. The work is the app's, in a tab behind the
page (an `iframe` in the extension would get a storage of its own, without the person's recipes):

1. The popup hands the page to the service worker (`background.ts`), which keeps it as a job in `chrome.storage.session`
   (`jobs.ts`; in memory, gone with the browser) and opens `/extension-save#extension-job=<extension id>.<job id>` in an
   inactive tab. Without a connection it says so at once and opens nothing.
2. That page (`src/app/extension-save.tsx`) asks the extension for the job's page (`src/lib/extensionJob.ts`). **A website
   could open the same address, so the address never holds the recipe**, and the app saves only what the extension answers.
   The extension answers only the tab it opened itself, and once. Once the extension is in a store, the production app
   asks only that one (`trustedExtension`), so another extension can't put recipes into the account. Without an answer the page leads to the recipes.
3. It imports the page like any link, stores the photo and the recipe in the collection shown, tells the extension
   (`saved`, or `failed` with why), waits for the upload to the account (`syncNow`) and says `done`. The extension then
   closes the tab, unless the person went on from it to the rest of the app (`left`): then it is theirs. A tab closed or
   loaded again early, or one without an answer after three minutes (`chrome.alarms`), counts as failed.
4. The popup follows the job, open or opened again. "Saved" is said of that page until it is loaded again. A save that
   failed puts a "!" on the icon until the popup is opened, which then starts with that recipe and "Try again", whatever
   page is in front.

Nobody has looked over what the import filled in, so the recipe says **"Not checked yet"** in the lists until it is opened
or edited (`src/lib/uncheckedRecipes.ts`, `RecipeRow unchecked`). The words stand alone
under its title, in place of the time, the source and the rating. It is kept in this browser's `localStorage`, not with the
recipe: it is a reminder for the person who saved it, and other devices and people never see it.

**Edit before saving**, and **Take a closer look** on a page without recipe data, open the form instead, as follows.

## How the pieces connect

1. Pressing the extension's icon reads the tab once (`activeTab`, so the install asks for no permission on all
   sites): the page's schema.org/Recipe JSON-LD, its title, sharing tags (`og:image`) and main text.
2. "Edit before saving" opens `https://recipe-buddy.expo.app/add#extension=<payload>`. The payload is base64url of the UTF-8 JSON
   `{ "v": 1, "url": "https://…", "page": "<html>…" }`, at most 200,000 characters of page. It is in the fragment,
   which a browser never sends to a server.
3. `src/lib/extensionHandoff.ts` reads it when the app starts, before the router, and takes it off the address at once
   (`history.replaceState`), so a reload or going back never reads it twice. `decodeHandoff` and `encodeHandoff` are
   the format, for the extension's build and the tests.
4. The Add page's `LinkImportField` takes it (`pendingExtensionHandoff`, then `finishExtensionHandoff`), puts the
   address in the field and reads it at once, busy from its first frame, like a link shared from another app.
5. `requestImport` sends it as the import's `page: { html, finalUrl }`, the same way in as a page the phone read
   itself (`docs/features/import.md`, "The phone reads the page first"). The server reads it instead of fetching, so
   recipes behind a login or a paywall come through, and it counts against the daily import limit like any other.

Everything after that is the usual link import (`docs/features/import.md`): the review form, or offline the waiting
list (which keeps only the link).

## The line on the Add page

Under the link field's note, a second line: "Or save it straight from the page with the extension for Chrome." with
the last words a `TextLink role="link"` to the store. `TextField note` takes its lines as an element (`Text variant="hint"` lines) for this.

It shows only where it can be acted on (`useExtensionOffer` in `src/lib/browserExtension.web.ts`; on iOS and Android
it is always null):

- a desktop browser built on Chromium (`navigator.userAgentData`, not `mobile`); the link names the browser where it
  tells its own name (Edge, Brave, Opera), else Chrome, and Edge links to Edge's store;
- the extension is listed in that store (`listings`; until it is, nothing is offered);
- the extension isn't installed. The app asks it once when it starts (`chrome.runtime.sendMessage` to the extension's
  id, which lists the app under `externally_connectable` and answers `{ ok: true }`), and keeps the answer in
  `localStorage`, so the next visit knows before the page draws. If the answer comes after the page has shown, the
  line closes its room (`Presence`, the usual 250ms: it goes by itself, not by the person's hand).

While a link is read the line stays under the reading hint: closing it would move the Import button under the pointer
on a narrow window. The sentence is one text per language with `%{link}` where the link goes, and "for Chrome" never
breaks between its words.

Atlas states: `extensionSave.saving` (the tab that saves), `overview.unchecked`, `add.extensionHint`, `add.extensionHintNoRecipe`, `add.extensionHintBlocked` (the frame pretends to be Chrome on a computer).

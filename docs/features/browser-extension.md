# The browser extension

A browser extension for Chrome and the browsers built on it (Edge, Brave, Opera, Arc) saves the recipe on the page you
are reading. Approved mock: `docs/mocks/browser-extension.html` (popup A, Add page line H2). The extension itself
(`extension/`, its popup, its build) comes in its own pull request; this page describes the app's side, which is in
place already.

## How the pieces connect

1. Pressing the extension's icon reads the tab once (`activeTab`, so the install asks for no permission on all
   sites): the page's schema.org/Recipe JSON-LD, its title, sharing tags (`og:image`) and main text.
2. Save opens `https://recipe-buddy.expo.app/add#extension=<payload>`. The payload is base64url of the UTF-8 JSON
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

Atlas states: `add.extensionHint`, `add.extensionHintNoRecipe`, `add.extensionHintBlocked` (the frame pretends to be Chrome on a computer).

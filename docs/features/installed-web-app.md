# The web app on a home screen

The web app can be put on a phone's home screen (or installed on a computer). Opened from there it has a window of its own, without the browser's address bar. Nothing in the app offers it: it is the browser's own menu ("Add to Home screen" or "Install" in Chrome, Share › "Add to Home Screen" on iOS).

- **`public/manifest.json`** says what it is called, its icons and that it opens as an app (`display: standalone`), always at the overview. Its colors are the theme's `frame`, so the launch screen runs into the empty page the server writes (`OpeningPage`). JSON can't read the theme: change them there by hand when `frame` changes.
- **`src/app/+html.tsx`** is the HTML around every page: Expo's own, with the manifest, iOS's icon and iOS's title added.
- **Icons** (`public/icons/`) are drawn by `npm run icons` from the app icon's drawing: a rounded one, a full one whose hat stays in the middle 80% (`maskable`, Android cuts it to the launcher's shape), and iOS's.
- **The status bar** takes the frame's color there, as in the iOS and Android apps; in a browser tab the bars keep the dark of the text (`WebStyles.web.tsx`, the `theme-color`).
- **No service worker**: it doesn't make the app open offline, and a deploy is there on the next load, as in a tab.
- **On iOS the home screen app has its own storage**, apart from Safari's: recipes kept only in Safari are not in it. Signing in brings them. On Android it shares Chrome's storage.

Tested in `e2e/installed.spec.ts` (the manifest as Chrome reads it, every icon). The installed app itself can't be opened in the tests.

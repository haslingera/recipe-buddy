# App links

<!-- Moved verbatim out of CLAUDE.md, which points here. Keep it up to date in the same pull request as a change to this part of the app. -->

App links: on Android, invite links and sent recipes (`https://recipe-buddy.expo.app/invite/…` and `/sent/…`) open in the app when it is installed (`android.intentFilters` in `app.json` with `autoVerify`), where Expo Router opens the same route; without the app they open on the web as before. Android checks `/.well-known/assetlinks.json` on that host, which `.github/workflows/web-deploy.yml` writes into `public/` before each export from the app's signing fingerprint in its EAS credentials (with `EXPO_TOKEN`); if EAS doesn't answer, the deploy goes on without it and links open in the browser. iOS has no builds yet and so no universal links (they need the Apple team id in `associatedDomains`).

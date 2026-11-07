@AGENTS.md

# RecipeBuddy

Persönliche Rezeptsammlung. Rezepte kommen per Link, per Foto oder werden selbst geschrieben. Die App speichert das komplette Rezept, damit das Original nicht mehr gebraucht wird (nur eine Notiz zur Herkunft). Nachkochen passiert direkt in der App.

Plattformen: iOS, Android und Web aus einer Codebasis. Getestet wird auf allen dreien.

## Sprachen

Deutsch und Englisch. Standard ist die Sprache des Geräts, in den Einstellungen lässt sie sich festlegen (gespeichert über `expo-sqlite/localStorage`).

- Alle sichtbaren Texte laufen über `t()` aus `useLanguage()` (`src/i18n/`). Keine Texte direkt in Komponenten schreiben.
- Neue Texte immer in beiden Sprachen in `src/i18n/translations.ts` anlegen. Englisch ist über den Typ `Translations` an Deutsch gekoppelt, fehlende Schlüssel fallen im Typecheck auf.
- Zahlen und Zeiten über die Helfer in `src/lib/format.ts` formatieren, die die aktive Sprache berücksichtigen.

## Arbeitsweise

- Gearbeitet wird auf Branches mit Pull Requests gegen `main`, auch aus Cloud-Sitzungen vom Handy.
- Jeder Pull Request bekommt automatisch eine Web-Vorschau über EAS Hosting (`.eas/workflows/pr-preview.yml`), der Link landet als Kommentar im PR. `main` wird als Produktions-Web-Version veröffentlicht (`.eas/workflows/deploy.yml`).
- Vor jedem Commit: `npx tsc --noEmit` und `npm run lint`.

## Tech-Stack

- Expo (SDK 58) mit TypeScript, Expo Router (Routen in `src/app/`)
- Lokale Daten: `expo-sqlite` (auch im Web, siehe `metro.config.js` für WASM und COOP/COEP-Header)
- IDs: UUIDs über `expo-crypto`
- Später: Supabase (Auth, Sync, Teilen), Import über eine Edge Function

## Datenmodell

Ein Rezept (`src/types/recipe.ts`), eine Tabelle `recipes` (`src/db/`):

- `id` (UUID), `title`, `description`, `servings`, `prepTime`, `cookTime` (Minuten)
- `ingredients[]`: `{ amount, unit, name, group? }`, strukturiert, damit Portionen umrechnen später klappt
- `steps[]`: `{ text }`
- `imagePath`, `sourceNote`, `sourceUrl`, `tags[]`
- `createdAt`, `updatedAt` (ISO-Strings) auf jedem Datensatz, damit Sync später ein Zusatz ist und kein Umbau

Listen (`ingredients`, `steps`, `tags`) liegen als JSON-Spalten in der Zeile. Schemaänderungen nur über neue Migrationen in `src/db/migrations.ts` (`PRAGMA user_version`).

## Phasen

1. **Grundgerüst** (aktuell): Übersicht, Plus-Button mit Auswahl (Link, Foto, selbst schreiben), manuelles Formular, Rezeptdetail, lokale Speicherung
2. Kochmodus: Schritt für Schritt, große Schrift, Bildschirm bleibt an, Zutaten abhaken
3. Import per Link: schema.org/Recipe (JSON-LD), LLM als Fallback, immer erst ein Entwurf zum Prüfen
4. Import per Foto: Kamera oder Galerie, Vision-Modell, derselbe Prüf-Screen
5. Komfort: Suche, Tags, Portionen umrechnen, Bilder, Einkaufsliste
6. Konto und Sync
7. Teilen mit Freundin und Freunden

Regel: Nur die aktuelle Phase bauen, nichts vorwegnehmen.

## Design

Entwürfe: https://claude.ai/artifact/58xDWSBuGRCD89G63bMtbk. Entschieden ist **Richtung A**: rund, erdig, gemütlich (Fraunces für Überschriften, DM Sans für Text, Terrakotta, Senfgelb, Olivgrün auf Creme). Richtung B wird nicht weiterverfolgt. Farben liegen zentral in `src/theme.ts`.

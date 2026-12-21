# Cover photos

<!-- Moved verbatim out of CLAUDE.md, which points here. Keep it up to date in the same pull request as a change to this part of the app. -->

Cover photos: `src/lib/photoPicker.ts` (iOS and Android: `expo-image-picker`, whose editor crops to 4:3) and `photoPicker.web.ts` (file picker, or the camera on a phone; centered crop to 4:3 and at most 1600px wide, as JPEG). `CoverPhotoField` (recipe form) builds on the kit's `PhotoField`, `Photo` and `Sheet`; a picked photo is only stored when the recipe is saved. In the form the photo is only cropped to fit, so it does not have to be 4:3: on a phone the field is a low full-width banner (`photoBannerHeight` in `src/theme.ts`), from 900px window width it sits left of the basics, 280px wide and as tall as they are (`fill`).

## Without a photo: a drawing of the dish

Approved in `docs/mocks/dish-drawings.html`. A recipe without a photo shows a drawing of what it is wherever a photo would be:

- **The recipe page** (`RecipeView`): the cover keeps the photo's frame and size rules (4:3 across a phone, a 280px banner wider, beside the text from 900px: there at least 4:3 of its column, so the whole photo shows, and taller only where the text beside it is taller; a drawing in its place is as tall as the text, at least 160px), in `colors.track` with `radius.medium`, and the drawing in its middle in full color: 128px across the page, 96px beside the text. A recipe someone sent shows it too.
- **A recipe row** (`RecipeRow`, so the overview, a cookbook and search results): the tile that held the chef hat shows the drawing reduced, as quiet as an icon: 28px, lines 1.9 in `colors.muted`, the color shapes in the same grey at 25% and exactly inside the lines (not printed shifted, unlike the full drawing). Each is scaled so its longer side is the same, like an icon set.

The drawings (`DishDrawing` in `src/components/ui/dishDrawings.tsx`, 35 of them, catalog section "Empty state", full over a centre cross and reduced in a `MediaRow`; atlas `recipe.bare`, `recipe.long` and `recipe.pot`, a title nothing matches) are drawn like the empty-state drawings, each with its optical centre measured once (its lines' middle, half way towards lines and color together), so it sits in the middle of its frame by eye. They are decoration, hidden from screen readers.

Which one a recipe gets: `dishKind(title, tags)` in `src/lib/dishDrawing.ts` (tests in `scripts/dishDrawing.test.mjs`). The words of the title are compared with each drawing's English and German keywords; a keyword longer than 3 letters also matches at the start or end of a word (Apfel*kuchen*), one marked exact only as the whole word. A dish beats an ingredient ("Lemon pasta" is pasta, "Apfelkuchen" a cake), a whole word beats part of one ("Pfannkuchen" is pancakes, not a cake), and of two alike the later word wins, since a title usually names the dish last ("Chicken noodle soup" is soup). If the title finds nothing the tags are tried, then it is the pot. Nothing is stored or synced: renaming a recipe can change its drawing, and adding a photo replaces it.

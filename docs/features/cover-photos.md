# Cover photos

<!-- Moved verbatim out of CLAUDE.md, which points here. Keep it up to date in the same pull request as a change to this part of the app. -->

Cover photos: `src/lib/photoPicker.ts` (iOS and Android: `expo-image-picker`, whose editor crops to 4:3) and `photoPicker.web.ts` (file picker, or the camera on a phone; centered crop to 4:3 and at most 1600px wide, as JPEG). `CoverPhotoField` (recipe form) builds on the kit's `PhotoField`, `Photo` and `Sheet`; a picked photo is only stored when the recipe is saved. In the form the photo is only cropped to fit, so it does not have to be 4:3: on a phone the field is a low full-width banner (`photoBannerHeight` in `src/theme.ts`), from 900px window width it sits left of the basics, 280px wide and as tall as they are (`fill`).

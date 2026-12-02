// What the app and the server share about reading a recipe from photos (src/lib/recipeImport/photos.ts). Kept apart so
// the app doesn't bundle the server's code.

/** At most this many photos of one recipe (a spread over two pages, both sides of a card). */
export const maxPhotos = 4;

/** Where the picture of the dish is: on which photo (0-based), and its box in thousandths of the photo's size. */
export type DishBox = { photo: number; top: number; left: number; bottom: number; right: number };

export type PhotoImportError = 'invalid_photos' | 'no_recipe_in_photo' | 'unavailable';

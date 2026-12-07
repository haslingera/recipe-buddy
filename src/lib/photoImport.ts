// The app's side of reading a recipe from photos: sends them to the server (src/app/import-photos+api.ts), cuts the
// dish out of its photo as the cover, and hands the draft to the form.
import { sessionHeaders } from './account';
import type { ImportedDraft } from './recipeImport/jsonLd';
import type { DishBox, PhotoImportError } from './recipeImport/photoTypes';
import { importedRecipe, setPendingImport } from './linkImport';
import { cropCover, encodePagePhoto } from './pagePhotos';
import { boxInPhoto, type Piece } from './photoPieces';

export { maxPhotos } from './recipeImport/photoTypes';

export type PhotoImportProblem = PhotoImportError | 'offline' | 'unreadable';

/** Reads the recipe on the photos (in order) and leaves it for the form as a draft. Gives back what went wrong, if anything. */
export async function importFromPhotos(uris: string[], tags: string[] = []): Promise<PhotoImportProblem | null> {
  // Every image sent, with the photo it comes from and its part of it (a long screenshot is sent in pieces)
  let images: { data: string; photo: number; piece: Piece }[];
  try {
    const encoded = await Promise.all(uris.map(encodePagePhoto));
    images = encoded.flatMap((pieces, photo) => pieces.map(({ data, piece }) => ({ data, photo, piece })));
  } catch (error) {
    console.warn(`Photo import: a photo could not be prepared: ${error instanceof Error ? error.message : String(error)}`);
    return 'unreadable';
  }

  let response: Response;
  try {
    response = await fetch('/import-photos', {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...(await sessionHeaders()) },
      body: JSON.stringify({ photos: images.map((image) => image.data), tags }),
    });
  } catch {
    return 'offline';
  }
  const text = await response.text().catch(() => '');
  let body: Partial<{ draft: ImportedDraft; dish: DishBox | null; error: PhotoImportError; reason: string }> = {};
  try {
    body = JSON.parse(text);
  } catch {
    // Not our answer, e.g. a hosting error page
  }
  if (!body.draft) {
    // For whoever looks into it in the browser's console; the screen shows the message for the error
    console.warn(`Photo import failed: ${body.error ?? `the server answered ${response.status}: ${text.slice(0, 300)}`}${body.reason ? ` (${body.reason})` : ''}`);
    return body.error ?? 'unavailable';
  }

  const dish = body.dish;
  const image = dish ? images[dish.photo] : undefined;
  const cover =
    dish && image ? await cropCover(uris[image.photo], boxInPhoto(image.piece, { top: dish.top / 1000, left: dish.left / 1000, bottom: dish.bottom / 1000, right: dish.right / 1000 })) : null;
  const { recipe, fills } = importedRecipe(body.draft, null);
  setPendingImport({ recipe, fills, photo: cover, photos: uris.length });
  return null;
}

// The photos picked on the Add page wait here while the app moves to the photo page. Only in memory.
let pendingPhotos: { uri: string }[] = [];

export function setPendingPhotos(photos: { uri: string }[]) {
  pendingPhotos = photos;
}

export function readPendingPhotos(): { uri: string }[] {
  return pendingPhotos;
}

export function clearPendingPhotos() {
  pendingPhotos = [];
}

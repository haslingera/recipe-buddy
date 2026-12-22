// The app's side of reading a recipe from photos and PDFs: sends them to the server (src/app/import-photos+api.ts),
// cuts the dish out of its photo as the cover, and hands the draft to the form.
import { sessionHeaders } from './account';
import type { ImportedDraft } from './recipeImport/jsonLd';
import type { DishBox, PhotoImportError } from './recipeImport/photoTypes';
import { importedRecipe, setPendingImport } from './linkImport';
import { encodePdf } from './pageFiles';
import type { ImportPage, PdfTooBig } from './pageFileRules';
import { cropCover, encodePagePhoto } from './pagePhotos';
import { boxInPhoto, type Piece } from './photoPieces';

export { maxPhotos } from './recipeImport/photoTypes';
export type { ImportPage, PdfTooBig };

export type PhotoImportProblem = PhotoImportError | 'offline' | 'unreadable';

/** Reads the recipe on the photos and PDFs (in order) and leaves it for the form as a draft. Gives back what went wrong, if anything. */
export async function importFromPhotos(pages: ImportPage[], tags: string[] = []): Promise<PhotoImportProblem | null> {
  // Every image sent, with the page it comes from and its part of it (a long screenshot is sent in pieces; a PDF whole)
  let images: { data: string; pdf: boolean; photo: number; piece: Piece }[];
  try {
    const encoded = await Promise.all(
      pages.map(async (page) => (page.pdf ? [{ data: await encodePdf(page.uri), pdf: true, piece: { top: 0, bottom: 1 } }] : (await encodePagePhoto(page.uri)).map((piece) => ({ ...piece, pdf: false })))),
    );
    images = encoded.flatMap((pieces, photo) => pieces.map(({ data, pdf, piece }) => ({ data, pdf, photo, piece })));
  } catch (error) {
    console.warn(`Photo import: a photo could not be prepared: ${error instanceof Error ? error.message : String(error)}`);
    return 'unreadable';
  }

  let response: Response;
  try {
    response = await fetch('/import-photos', {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...(await sessionHeaders()) },
      body: JSON.stringify({ photos: images.map((image) => (image.pdf ? { pdf: image.data } : image.data)), tags }),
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
  // No cover from a PDF: the app has no picture of its page
  const cover =
    dish && image && !image.pdf ? await cropCover(pages[image.photo].uri, boxInPhoto(image.piece, { top: dish.top / 1000, left: dish.left / 1000, bottom: dish.bottom / 1000, right: dish.right / 1000 })) : null;
  const { recipe, fills } = importedRecipe(body.draft, null);
  // Read only from PDFs: the form says so; with a photo among them it counts the pages as photos
  if (pages.every((page) => page.pdf)) setPendingImport({ recipe, fills, photo: null, pdf: true });
  else setPendingImport({ recipe, fills, photo: cover, photos: pages.length });
  return null;
}

// The photos and PDFs picked on the Add page wait here while the app moves to the photo page. Only in memory.
let pendingPhotos: ImportPage[] = [];
// A PDF picked with them was too big, so the photo page says so
let pendingTooBig: PdfTooBig = null;

export function setPendingPhotos(photos: ImportPage[], tooBig: PdfTooBig = null) {
  pendingPhotos = photos;
  pendingTooBig = tooBig;
}

export function readPendingTooBig(): PdfTooBig {
  return pendingTooBig;
}

export function readPendingPhotos(): ImportPage[] {
  return pendingPhotos;
}

export function clearPendingPhotos() {
  pendingPhotos = [];
  pendingTooBig = null;
}

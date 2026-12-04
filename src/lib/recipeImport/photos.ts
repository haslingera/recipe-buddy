// Reading a recipe from photos (a cookbook page, a card, a handwritten note) with a vision model. Server only.
import type { ImportedDraft } from './jsonLd';
import { answerShape, askModel, draftFromModelAnswer, inOwnWords, RecitationError, type Options } from './llm';
import { maxImages, maxPhotos, type DishBox, type PhotoImportError } from './photoTypes';

export { maxPhotos, type DishBox, type PhotoImportError };
export type PhotoImportResult = { draft: ImportedDraft; dish: DishBox | null } | { error: PhotoImportError; reason?: string };

const prompt = `You read photos of a recipe: a page of a cookbook or magazine, a recipe card, a handwritten note or a
screenshot. The photos are in order and together show one recipe (for example two pages of a book, or both sides of a
card), and they may overlap: copy what two photos both show only once. A long screenshot comes as several photos cut
from it from top to bottom, each overlapping the next a little. Copy out that recipe exactly as written. Do not invent anything and do not add ingredients or steps that are not
written there. Read handwriting carefully. If the photos show more than one recipe, take the one shown most completely.
In the rules below, "the page" means the photos.
${answerShape}
- The photos may show only part of a recipe, for example a page with only some of its steps, or only its ingredients.
  That still counts as a recipe: copy out what is there, and "found" is true. "found" is false only if the photos show
  no ingredients and no preparation steps at all. This replaces the rule about "found" above.
- "title" is the recipe's title as written on the photos, or "" if they don't show it. Never make one up.
- Also add "dish": where a photograph or drawing of the finished dish is printed on the photos, as
  {"photo": <number of the photo, starting at 1>, "box": [ymin, xmin, ymax, xmax]} with coordinates from 0 to 1000
  relative to that photo. If a photo shows the dish itself rather than a page, the box is the dish on it.
  "dish" is null if there is no picture of the dish. Never box text, a person or the book's cover.`;

/** The model's box around the dish, or null if there is none or it doesn't make sense. Never trusts its shape. */
export function dishFromModelAnswer(answer: string, photoCount: number): DishBox | null {
  let data: unknown;
  try {
    data = JSON.parse(answer.replace(/^```(?:json)?\s*|\s*```$/g, ''));
  } catch {
    return null;
  }
  const dish = (data as { dish?: unknown } | null)?.dish;
  if (typeof dish !== 'object' || dish === null) return null;
  const { photo, box } = dish as { photo?: unknown; box?: unknown };
  if (typeof photo !== 'number' || !Number.isInteger(photo) || photo < 1 || photo > photoCount) return null;
  if (!Array.isArray(box) || box.length !== 4 || !box.every((value) => typeof value === 'number' && Number.isFinite(value))) return null;
  const [top, left, bottom, right] = (box as number[]).map((value) => Math.min(1000, Math.max(0, value)));
  // Too small to be a cover: a crumb, a thumbnail or a misread
  if (bottom - top < 120 || right - left < 120) return null;
  return { photo: photo - 1, top, left, bottom, right };
}

/** Base64 of a JPEG, as the app sends it. */
const base64 = /^[A-Za-z0-9+/]+={0,2}$/;
/** About 3 MB of JPEG per photo; the app sends them at most 2000px on their long side. */
const maxPhotoChars = 4_000_000;

/** The photos from a request body, or null if they aren't what the app sends. */
export function photosFromBody(body: unknown): string[] | null {
  const photos = (body as { photos?: unknown } | null)?.photos;
  if (!Array.isArray(photos) || photos.length === 0 || photos.length > maxImages) return null;
  if (!photos.every((photo) => typeof photo === 'string' && photo.length > 100 && photo.length <= maxPhotoChars && base64.test(photo))) return null;
  return photos as string[];
}

export async function recipeFromPhotos(photos: string[], options: Options): Promise<PhotoImportResult> {
  const images = photos.flatMap((data, index) => [{ text: `PHOTO ${index + 1}:` }, { inlineData: { mimeType: 'image/jpeg', data } }]);
  // Photos take the model longer than a page's text
  const ask = (question: string) => askModel([{ text: question }, ...images], options, 45_000);
  let answer: string;
  try {
    try {
      answer = await ask(prompt);
    } catch (error) {
      // A recipe printed in a book or on a big site: Gemini won't copy it word for word, so it writes the steps itself
      if (!(error instanceof RecitationError)) throw error;
      answer = await ask(`${prompt}\n${inOwnWords}`);
    }
  } catch (error) {
    return { error: 'unavailable', reason: error instanceof Error ? error.message : String(error) };
  }
  const draft = draftFromModelAnswer(answer, null, true);
  if (!draft) return { error: 'no_recipe_in_photo', reason: 'The model found no recipe on the photos' };
  return { draft, dish: dishFromModelAnswer(answer, photos.length) };
}

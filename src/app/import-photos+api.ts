import { withinImportLimit } from '@/lib/recipeImport/importLimit';
import { defaultModel, tagList } from '@/lib/recipeImport/importRecipe';
import { photosFromBody, recipeFromPhotos } from '@/lib/recipeImport/photos';

// POST /import-photos with { "photos": ["<base64 JPEG>" or { "pdf": "<base64 PDF>" }, …] } (in order, at most 4 photos or
// PDFs; a long screenshot comes in pieces). Answers { draft, dish } or { error }.
// Runs on the server (EAS Hosting) so the model's key stays here.
export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    body = undefined;
  }
  const photos = photosFromBody(body);
  if (!photos) return Response.json({ error: 'invalid_photos' }, { status: 400 });

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    console.warn('Photo import failed: GEMINI_API_KEY is not set');
    return Response.json({ error: 'unavailable', reason: 'GEMINI_API_KEY is not set' }, { status: 503 });
  }

  if (!(await withinImportLimit(request, { SUPABASE_SECRET_KEY: process.env.SUPABASE_SECRET_KEY }))) {
    return Response.json({ error: 'limit' }, { status: 429 });
  }

  try {
    const result = await recipeFromPhotos(photos, { apiKey, model: process.env.GEMINI_MODEL || defaultModel }, tagList((body as { tags?: unknown }).tags));
    // Shows in the Expo Hosting logs of the deployment
    if ('error' in result) console.warn(`Photo import of ${photos.length} image(s) (${photos.filter((photo) => photo.pdf).length} PDF) failed: ${result.error}${result.reason ? ` (${result.reason})` : ''}`);
    return Response.json(result, { status: 'error' in result ? (result.error === 'unavailable' ? 502 : 422) : 200 });
  } catch (error) {
    const reason = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
    console.error(`Photo import crashed: ${reason}`);
    return Response.json({ error: 'unavailable', reason }, { status: 500 });
  }
}

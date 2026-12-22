import { withinImportLimit } from '@/lib/recipeImport/importLimit';
import { defaultModel, tagList } from '@/lib/recipeImport/importRecipe';
import { recipeFromPastedText, textFromBody } from '@/lib/recipeImport/pastedText';

// POST /import-text with { "text": "…", "tags": […] }: a recipe's text, pasted or shared. Answers { draft } or { error }.
// Runs on the server (EAS Hosting) so the model's key stays here.
export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    body = undefined;
  }
  const text = textFromBody(body);
  if (!text) return Response.json({ error: 'invalid_text' }, { status: 400 });

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    console.warn('Text import failed: GEMINI_API_KEY is not set');
    return Response.json({ error: 'unavailable', reason: 'GEMINI_API_KEY is not set' }, { status: 503 });
  }

  if (!(await withinImportLimit(request, { SUPABASE_SECRET_KEY: process.env.SUPABASE_SECRET_KEY }))) {
    return Response.json({ error: 'limit' }, { status: 429 });
  }

  try {
    const result = await recipeFromPastedText(text, { apiKey, model: process.env.GEMINI_MODEL || defaultModel }, tagList((body as { tags?: unknown }).tags));
    // Shows in the Expo Hosting logs of the deployment (the length only: the text is the person's own)
    if ('error' in result) console.warn(`Text import of ${text.length} characters failed: ${result.error}${result.reason ? ` (${result.reason})` : ''}`);
    return Response.json(result, { status: 'error' in result ? (result.error === 'unavailable' ? 502 : 422) : 200 });
  } catch (error) {
    const reason = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
    console.error(`Text import crashed: ${reason}`);
    return Response.json({ error: 'unavailable', reason }, { status: 500 });
  }
}

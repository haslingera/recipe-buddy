import { withinImportLimit } from '@/lib/recipeImport/importLimit';
import { defaultModel } from '@/lib/recipeImport/importRecipe';
import { suggestTidying, tidyBody } from '@/lib/recipeImport/tidyTags';

// POST /tag-suggestions with { "language": "de" | "en", "recipes": [{ title, tags, ingredients }], "keep"?: string[] }.
// Answers { suggestions } or { error }. The Tidy up tags page asks (src/lib/useTagTidy.ts).
export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    body = undefined;
  }
  const asked = tidyBody(body);
  if (!asked) return Response.json({ error: 'invalid' }, { status: 400 });

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return Response.json({ error: 'unavailable', reason: 'GEMINI_API_KEY is not set' }, { status: 503 });
  // A limit of its own, so tidying up never takes away imports
  if (!(await withinImportLimit(request, { SUPABASE_SECRET_KEY: process.env.SUPABASE_SECRET_KEY }, 'tidy'))) {
    return Response.json({ error: 'limit' }, { status: 429 });
  }

  try {
    const suggestions = await suggestTidying(asked, { apiKey, model: process.env.GEMINI_MODEL || defaultModel });
    return Response.json({ suggestions });
  } catch (error) {
    const reason = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
    console.warn(`Tidying the tags of ${asked.recipes.length} recipe(s) failed: ${reason}`);
    return Response.json({ error: 'unavailable', reason }, { status: 502 });
  }
}

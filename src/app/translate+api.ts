import { withinImportLimit } from '@/lib/recipeImport/importLimit';
import { defaultModel } from '@/lib/recipeImport/importRecipe';
import { translateRecipes, translationBody } from '@/lib/recipeImport/translate';

// POST /translate with { "target": "de" | "en", "recipes": [{ id, card?, body? }] }. Answers { recipes } or { error }.
// The app asks when a recipe is shown in a language it isn't written in (src/lib/useTranslations.ts).
export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    body = undefined;
  }
  const asked = translationBody(body);
  if (!asked) return Response.json({ error: 'invalid' }, { status: 400 });

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return Response.json({ error: 'unavailable', reason: 'GEMINI_API_KEY is not set' }, { status: 503 });
  // A limit of its own, generous enough for a whole collection, so translating never takes away imports
  if (!(await withinImportLimit(request, { SUPABASE_SECRET_KEY: process.env.SUPABASE_SECRET_KEY }, 'translate'))) {
    return Response.json({ error: 'limit' }, { status: 429 });
  }

  try {
    const recipes = await translateRecipes(asked.target, asked.recipes, { apiKey, model: process.env.GEMINI_MODEL || defaultModel });
    return Response.json({ recipes });
  } catch (error) {
    const reason = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
    console.warn(`Translating ${asked.recipes.length} recipe(s) failed: ${reason}`);
    return Response.json({ error: 'unavailable', reason }, { status: 502 });
  }
}

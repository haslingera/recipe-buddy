import { withinImportLimit } from '@/lib/recipeImport/importLimit';
import { defaultModel } from '@/lib/recipeImport/importRecipe';
import { estimateNutrition, nutritionBody } from '@/lib/recipeImport/nutrition';

// POST /nutrition with { "title": string, "lines": [{ id, line, grams? }] }. Answers { ingredients } or { error }.
// The app asks when a recipe is opened without its nutrition, or after its ingredients changed (src/lib/useNutrition.ts).
export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    body = undefined;
  }
  const asked = nutritionBody(body);
  if (!asked) return Response.json({ error: 'invalid' }, { status: 400 });

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return Response.json({ error: 'unavailable', reason: 'GEMINI_API_KEY is not set' }, { status: 503 });
  // A limit of its own, so working out nutrition never takes away imports
  if (!(await withinImportLimit(request, { SUPABASE_SECRET_KEY: process.env.SUPABASE_SECRET_KEY }, 'nutrition'))) {
    return Response.json({ error: 'limit' }, { status: 429 });
  }

  try {
    const ingredients = await estimateNutrition(asked.title, asked.lines, { apiKey, model: process.env.GEMINI_MODEL || defaultModel });
    return Response.json({ ingredients });
  } catch (error) {
    const reason = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
    console.warn(`Working out nutrition for ${asked.lines.length} line(s) failed: ${reason}`);
    return Response.json({ error: 'unavailable', reason }, { status: 502 });
  }
}

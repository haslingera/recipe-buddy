import { findDiet } from '@/lib/recipeImport/diet';
import { withinImportLimit } from '@/lib/recipeImport/importLimit';
import { defaultModel } from '@/lib/recipeImport/importRecipe';
import { estimateNutrition, nutritionBody } from '@/lib/recipeImport/nutrition';

// POST /nutrition with { "title": string, "lines": [{ id, line, grams? }], "diet"?: [{ id, name }] }. Answers
// { ingredients, diet? } or { error }: `lines` for the nutrition, `diet` for what the ingredients contain (the hints for
// someone with food preferences). Two questions to the model side by side, so one failing leaves the other's answer.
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
    const options = { apiKey, model: process.env.GEMINI_MODEL || defaultModel };
    const [nutrition, diet] = await Promise.allSettled([
      asked.lines.length ? estimateNutrition(asked.title, asked.lines, options) : [],
      asked.diet.length ? findDiet(asked.title, asked.diet, options) : [],
    ]);
    if (nutrition.status === 'rejected' && (diet.status === 'rejected' || !asked.diet.length)) throw nutrition.reason;
    if (diet.status === 'rejected' && !asked.lines.length) throw diet.reason;
    for (const each of [nutrition, diet]) if (each.status === 'rejected') console.warn(`Half of the nutrition question failed: ${String(each.reason)}`);
    return Response.json({
      ...(nutrition.status === 'fulfilled' ? { ingredients: nutrition.value } : {}),
      ...(diet.status === 'fulfilled' && asked.diet.length ? { diet: diet.value } : {}),
    });
  } catch (error) {
    const reason = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
    console.warn(`Working out nutrition for ${asked.lines.length + asked.diet.length} line(s) failed: ${reason}`);
    return Response.json({ error: 'unavailable', reason }, { status: 502 });
  }
}

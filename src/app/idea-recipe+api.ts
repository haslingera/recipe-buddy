import { recipeBody } from '@/lib/justCook/ideas';
import { writeIdeaRecipe } from '@/lib/recipeImport/ideaRecipe';
import { withinImportLimit } from '@/lib/recipeImport/importLimit';
import { defaultModel } from '@/lib/recipeImport/importRecipe';
import { QuotaError } from '@/lib/recipeImport/llm';

// POST /idea-recipe with a RecipeRequest (src/lib/justCook/ideas.ts). Answers { draft }, an import's draft, or { error }.
// The page of an idea asks (src/lib/justCook/useIdeaRecipe.ts).
export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    body = undefined;
  }
  const asked = recipeBody(body);
  if (!asked) return Response.json({ error: 'invalid' }, { status: 400 });

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return Response.json({ error: 'unavailable', reason: 'GEMINI_API_KEY is not set' }, { status: 503 });
  // A limit of its own, so asking never takes away imports
  if (!(await withinImportLimit(request, { SUPABASE_SECRET_KEY: process.env.SUPABASE_SECRET_KEY }, 'ideaRecipes'))) {
    return Response.json({ error: 'limit' }, { status: 429 });
  }

  try {
    return Response.json({ draft: await writeIdeaRecipe(asked, { apiKey, model: process.env.GEMINI_MODEL || defaultModel }) });
  } catch (error) {
    const reason = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
    console.warn(`Writing an idea's recipe failed: ${reason}`);
    return Response.json({ error: error instanceof QuotaError ? 'busy' : 'unavailable', reason }, { status: 502 });
  }
}

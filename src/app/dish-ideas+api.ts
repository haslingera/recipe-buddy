import { ideasBody } from '@/lib/justCook/ideas';
import { findIdeas } from '@/lib/recipeImport/dishIdeas';
import { withinImportLimit } from '@/lib/recipeImport/importLimit';
import { defaultModel } from '@/lib/recipeImport/importRecipe';
import { QuotaError } from '@/lib/recipeImport/llm';

// POST /dish-ideas with an IdeasRequest (src/lib/justCook/ideas.ts). Answers { ideas } or { error }. Step 4 of Just cook
// asks (src/lib/justCook/useIdeas.ts). Not /just-cook: that is the page.
export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    body = undefined;
  }
  const asked = ideasBody(body);
  if (!asked) return Response.json({ error: 'invalid' }, { status: 400 });

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return Response.json({ error: 'unavailable', reason: 'GEMINI_API_KEY is not set' }, { status: 503 });
  // A limit of its own, so asking never takes away imports
  if (!(await withinImportLimit(request, { SUPABASE_SECRET_KEY: process.env.SUPABASE_SECRET_KEY }, 'ideas'))) {
    return Response.json({ error: 'limit' }, { status: 429 });
  }

  try {
    return Response.json({ ideas: await findIdeas(asked, { apiKey, model: process.env.GEMINI_MODEL || defaultModel }) });
  } catch (error) {
    const reason = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
    console.warn(`Thinking up dishes failed: ${reason}`);
    return Response.json({ error: error instanceof QuotaError ? 'busy' : 'unavailable', reason }, { status: 502 });
  }
}

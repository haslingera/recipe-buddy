import { withinImportLimit } from '@/lib/recipeImport/importLimit';
import { defaultModel } from '@/lib/recipeImport/importRecipe';
import { findSubstitutes, substitutesBody } from '@/lib/recipeImport/substitutes';

// POST /substitutes with a SubstituteRequest (src/lib/substitutes.ts). Answers { answer } or { error }. The recipe
// page asks when someone looks up an ingredient (src/lib/useSubstitutes.ts).
export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    body = undefined;
  }
  const asked = substitutesBody(body);
  if (!asked) return Response.json({ error: 'invalid' }, { status: 400 });

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return Response.json({ error: 'unavailable', reason: 'GEMINI_API_KEY is not set' }, { status: 503 });
  // A limit of its own, so asking never takes away imports
  if (!(await withinImportLimit(request, { SUPABASE_SECRET_KEY: process.env.SUPABASE_SECRET_KEY }, 'substitutes'))) {
    return Response.json({ error: 'limit' }, { status: 429 });
  }

  try {
    return Response.json({ answer: await findSubstitutes(asked, { apiKey, model: process.env.GEMINI_MODEL || defaultModel }) });
  } catch (error) {
    const reason = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
    console.warn(`Finding substitutes failed: ${reason}`);
    return Response.json({ error: 'unavailable', reason }, { status: 502 });
  }
}

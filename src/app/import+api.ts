import { importRecipe } from '@/lib/recipeImport/importRecipe';

// POST /import with { "url": "https://…" }. Answers { draft, sourceUrl } or { error }.
// Runs on the server (EAS Hosting) because a browser may not fetch other sites' pages, and the model's key stays here.
export async function POST(request: Request) {
  let url: unknown;
  try {
    url = ((await request.json()) as { url?: unknown }).url;
  } catch {
    url = undefined;
  }
  if (typeof url !== 'string' || url.length > 2048) return Response.json({ error: 'invalid_url' }, { status: 400 });

  const result = await importRecipe(url, { GEMINI_API_KEY: process.env.GEMINI_API_KEY, GEMINI_MODEL: process.env.GEMINI_MODEL });
  return Response.json(result, { status: 'error' in result ? (result.error === 'invalid_url' ? 400 : 422) : 200 });
}

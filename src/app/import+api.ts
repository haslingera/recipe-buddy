import { withinImportLimit } from '@/lib/recipeImport/importLimit';
import { importRecipe, maxSentPageLength, tagList } from '@/lib/recipeImport/importRecipe';

// POST /import with { "url": "https://…" }, and from the browser extension also { "page": "<html>…" }, the page as the
// browser showed it. Answers { draft, sourceUrl } or { error }.
// Runs on the server (EAS Hosting) because a browser may not fetch other sites' pages, and the model's key stays here.
export async function POST(request: Request) {
  let url: unknown;
  let page: unknown;
  let knownTags: string[] = [];
  try {
    const body = (await request.json()) as { url?: unknown; page?: unknown; tags?: unknown };
    url = body.url;
    page = body.page;
    knownTags = tagList(body.tags);
  } catch {
    url = undefined;
  }
  if (typeof url !== 'string' || url.length > 2048) return Response.json({ error: 'invalid_url' }, { status: 400 });
  if (page !== undefined && (typeof page !== 'string' || page.length > maxSentPageLength)) {
    return Response.json({ error: 'not_html', reason: `The page sent along must be text of at most ${maxSentPageLength} characters` }, { status: 400 });
  }

  try {
    const result = await importRecipe(url, {
      GEMINI_API_KEY: process.env.GEMINI_API_KEY,
      GEMINI_MODEL: process.env.GEMINI_MODEL,
      knownTags,
      withinLimit: () => withinImportLimit(request, { SUPABASE_SECRET_KEY: process.env.SUPABASE_SECRET_KEY }),
    }, typeof page === 'string' && page ? page : undefined);
    // Shows in the Expo Hosting logs of the deployment
    if ('error' in result) console.warn(`Import of ${url} failed: ${result.error}${result.reason ? ` (${result.reason})` : ''}`);
    return Response.json(result, { status: 'error' in result ? (result.error === 'invalid_url' ? 400 : result.error === 'limit' ? 429 : 422) : 200 });
  } catch (error) {
    // Anything unexpected still answers in our format, with what went wrong
    const reason = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
    console.error(`Import of ${url} crashed: ${reason}`);
    return Response.json({ error: 'unavailable', reason }, { status: 500 });
  }
}


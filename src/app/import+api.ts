import { withinImportLimit } from '@/lib/recipeImport/importLimit';
import { importRecipe, sentPage, tagList } from '@/lib/recipeImport/importRecipe';

// POST /import with { "url": "https://…", "tags": […], "page"?: { html, finalUrl } | null } (page: read by the phone). Answers { draft, sourceUrl } or { error }.
// Runs on the server (EAS Hosting) because a browser may not fetch other sites' pages, and the model's key stays here.
export async function POST(request: Request) {
  let url: unknown;
  let knownTags: string[] = [];
  // undefined: the app didn't try (the web); null: the phone tried and couldn't read the page
  let pageFromPhone: { html: string; finalUrl: string } | null | undefined;
  try {
    const body = (await request.json()) as { url?: unknown; tags?: unknown; page?: unknown };
    url = body.url;
    knownTags = tagList(body.tags);
    if ('page' in body) pageFromPhone = sentPage(body.page);
  } catch {
    url = undefined;
  }
  if (typeof url !== 'string' || url.length > 2048) return Response.json({ error: 'invalid_url' }, { status: 400 });

  try {
    const result = await importRecipe(url, {
      GEMINI_API_KEY: process.env.GEMINI_API_KEY,
      GEMINI_MODEL: process.env.GEMINI_MODEL,
      knownTags,
      pageFromPhone,
      withinLimit: () => withinImportLimit(request, { SUPABASE_SECRET_KEY: process.env.SUPABASE_SECRET_KEY }),
    });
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


import { withinImportLimit } from '@/lib/recipeImport/importLimit';
import { publicUrl } from '@/lib/recipeImport/page';

const maxImageBytes = 8 * 1024 * 1024;

// GET /import-photo?url=https://… gives the image at that address, so the web app can crop and store an imported
// recipe's cover photo (a browser may not read images from other sites). Images only, of a limited size, and
// so many a day (importLimit.ts).
export async function GET(request: Request) {
  const url = publicUrl(new URL(request.url).searchParams.get('url') ?? '');
  if (!url) return new Response('Not a public image address', { status: 400 });
  if (!(await withinImportLimit(request, { SUPABASE_SECRET_KEY: process.env.SUPABASE_SECRET_KEY }, 'photo'))) {
    return new Response('Too many photos today', { status: 429 });
  }

  let response: Response;
  try {
    response = await fetch(url, {
      signal: AbortSignal.timeout(10_000),
      // Some sites only hand out their photos to their own pages
      headers: { 'user-agent': 'Mozilla/5.0 (compatible; RecipeBuddy)', accept: 'image/*', referer: `${url.origin}/` },
    });
  } catch {
    return new Response('Image not reachable', { status: 502 });
  }
  const type = response.headers.get('content-type') ?? '';
  const length = Number(response.headers.get('content-length') ?? 0);
  if (!response.ok || !type.startsWith('image/') || type.includes('svg') || length > maxImageBytes) {
    return new Response(`Not a usable image: the site answered ${response.status} with ${type || 'no type'}, ${length || 'unknown'} bytes`, { status: 422 });
  }
  const bytes = await response.arrayBuffer();
  if (bytes.byteLength > maxImageBytes) return new Response('Image too large', { status: 422 });
  return new Response(bytes, { headers: { 'content-type': type, 'cache-control': 'private, max-age=600' } });
}

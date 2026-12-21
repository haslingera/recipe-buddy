// Fetching a recipe page and getting its text. Runs on the server only (the import API route), never in the app.
import { decodeEntities, plainText } from './jsonLd';
import { maxPageBytes } from './trimPage';

export { maxPageBytes };

/** Why an import failed. The app shows a message for each. */
export type ImportError =
  | 'invalid_url'
  | 'unreachable'
  /** The site turns away apps and servers (a bot blocker such as DataDome or Cloudflare's challenge) */
  | 'blocked'
  | 'not_html'
  | 'no_recipe'
  | 'unavailable'
  /** An Instagram or TikTok post whose caption the platform doesn't show */
  | 'no_caption'
  /** A post whose caption has no recipe (it may only be in the video) */
  | 'no_recipe_in_post'
  /** Today's model imports are used up for this visitor (importLimit.ts) */
  | 'limit';

const fetchTimeoutMs = 10_000;

/** An http(s) address of a public site, or null. Keeps the import from being pointed at addresses inside a network. */
export function publicUrl(input: string): URL | null {
  let url: URL;
  try {
    url = new URL(input.trim());
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
  if (url.username || url.password) return null;
  const host = url.hostname.toLowerCase();
  if (host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local') || host.endsWith('.internal')) return null;
  // IPv6 literals and IPv4 addresses are not recipe sites
  if (host.startsWith('[') || /^\d+(\.\d+){3}$/.test(host) || !host.includes('.')) return null;
  return url;
}

/**
 * A site that refuses to show its page to anything but a person's browser: 401 or 403, or the answer of a bot blocker
 * (DataDome, Cloudflare's challenge) whatever its status. NYT Cooking is one (DataDome, 403).
 */
export function blockedResponse(response: Pick<Response, 'status' | 'headers'>): boolean {
  if (response.status === 401 || response.status === 403) return true;
  const server = (response.headers.get('server') ?? '').toLowerCase();
  return server === 'datadome' || response.headers.has('x-datadome') || response.headers.get('cf-mitigated') === 'challenge';
}

/** The page's HTML, read up to a size limit. Throws an `ImportError` string. */
export async function fetchPage(url: URL): Promise<{ html: string; finalUrl: string }> {
  let response: Response;
  try {
    response = await fetch(url, {
      redirect: 'follow',
      signal: AbortSignal.timeout(fetchTimeoutMs),
      headers: { 'user-agent': 'Mozilla/5.0 (compatible; RecipeBuddy)', accept: 'text/html,application/xhtml+xml' },
    });
  } catch {
    throw 'unreachable' satisfies ImportError;
  }
  if (blockedResponse(response)) throw 'blocked' satisfies ImportError;
  if (!response.ok) throw 'unreachable' satisfies ImportError;
  const type = response.headers.get('content-type') ?? '';
  if (type && !/html|xml/i.test(type)) throw 'not_html' satisfies ImportError;

  // Read in pieces so a huge page is cut off instead of held in memory
  const reader = response.body?.getReader();
  if (!reader) throw 'unreachable' satisfies ImportError;
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (size < maxPageBytes) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      size += value.byteLength;
    }
  } catch {
    throw 'unreachable' satisfies ImportError;
  } finally {
    reader.cancel().catch(() => {});
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return { html: new TextDecoder('utf-8').decode(bytes), finalUrl: response.url || url.toString() };
}

function absoluteImage(address: string | undefined, pageUrl: string): string | null {
  if (!address) return null;
  try {
    const url = new URL(decodeEntities(address).trim(), pageUrl);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.toString() : null;
  } catch {
    return null;
  }
}

function attribute(tag: string, name: string): string | undefined {
  const match = tag.match(new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i'));
  return match ? (match[1] ?? match[2] ?? match[3]) : undefined;
}

// Pictures in a page that are not the dish: the site's logo, icons, people's avatars, tracking pixels
const notAPhoto = /logo|icon|avatar|gravatar|emoji|sprite|badge|banner|placeholder|pixel|spinner|loading|\.svg|\.gif|data:/i;

/**
 * The page's photo of the dish, for pages whose recipe data has none (or that have no recipe data). First what the
 * page names as its picture for sharing (`og:image`, `twitter:image`, `image_src`), then the first large photo in its
 * content.
 */
export function pageImage(html: string, pageUrl: string): string | null {
  for (const [tag] of html.matchAll(/<meta\b[^>]*>/gi)) {
    const key = (attribute(tag, 'property') ?? attribute(tag, 'name') ?? '').toLowerCase();
    if (key === 'og:image' || key === 'og:image:secure_url' || key === 'og:image:url' || key === 'twitter:image' || key === 'twitter:image:src') {
      const found = absoluteImage(attribute(tag, 'content'), pageUrl);
      if (found) return found;
    }
  }
  for (const [tag] of html.matchAll(/<link\b[^>]*>/gi)) {
    if ((attribute(tag, 'rel') ?? '').toLowerCase() === 'image_src') {
      const found = absoluteImage(attribute(tag, 'href'), pageUrl);
      if (found) return found;
    }
  }
  // The content's photos, often loaded lazily: the real address is then in a data attribute or the srcset
  const body = html.replace(/<(header|nav|footer|aside)\b[\s\S]*?<\/\1>/gi, ' ');
  for (const [tag] of body.matchAll(/<img\b[^>]*>/gi)) {
    const srcset = attribute(tag, 'data-lazy-srcset') ?? attribute(tag, 'data-srcset') ?? attribute(tag, 'srcset');
    const address =
      attribute(tag, 'data-lazy-src') ?? attribute(tag, 'data-src') ?? attribute(tag, 'data-orig-file') ?? srcset?.split(',')[0]?.trim().split(/\s+/)[0] ?? attribute(tag, 'src');
    if (!address || notAPhoto.test(address) || notAPhoto.test(attribute(tag, 'class') ?? '')) continue;
    const width = Number(attribute(tag, 'width') ?? 0);
    const height = Number(attribute(tag, 'height') ?? 0);
    if ((width && width < 300) || (height && height < 200)) continue;
    const found = absoluteImage(address, pageUrl);
    if (found) return found;
  }
  return null;
}

/**
 * The readable text of a page, for the model: no scripts, styles, menus or footers, one line per block,
 * at most `limit` characters.
 */
export function pageText(html: string, limit = 24_000): string {
  const title = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1];
  const body = html
    .replace(/<(script|style|noscript|svg|nav|footer|header|form|iframe|aside)\b[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ');
  const text = plainText(`${title ? `${title}\n` : ''}${body}`)
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .join('\n');
  return text.slice(0, limit);
}

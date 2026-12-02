// Fetching a recipe page and getting its text. Runs on the server only (the import API route), never in the app.
import { decodeEntities, plainText } from './jsonLd';

/** Why an import failed. The app shows a message for each. */
export type ImportError = 'invalid_url' | 'unreachable' | 'not_html' | 'no_recipe' | 'unavailable';

const maxPageBytes = 2 * 1024 * 1024;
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

/** The page's address for its cover photo from the `og:image` tag, if there is one. */
export function openGraphImage(html: string, pageUrl: string): string | null {
  const tags = html.matchAll(/<meta\b[^>]*>/gi);
  for (const [tag] of tags) {
    if (!/property\s*=\s*["']og:image(:secure_url)?["']/i.test(tag)) continue;
    const content = tag.match(/content\s*=\s*"([^"]*)"|content\s*=\s*'([^']*)'/i);
    const address = content?.[1] ?? content?.[2];
    if (!address) continue;
    try {
      const url = new URL(decodeEntities(address).trim(), pageUrl);
      if (url.protocol === 'https:' || url.protocol === 'http:') return url.toString();
    } catch {
      // Try the next tag
    }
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

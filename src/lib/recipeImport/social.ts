// Posts on Instagram and TikTok: the recipe is in the video and often written out in the caption. Only the caption is
// read (the videos are not open to servers). Server only.
import { decodeEntities } from './jsonLd';
import { fetchPage } from './page';

export type Platform = 'instagram' | 'tiktok';

export type Post = { caption: string; imageUrl: string | null };

export function socialPlatform(url: URL): Platform | null {
  const host = url.hostname.toLowerCase().replace(/^(www|m)\./, '');
  if (host === 'instagram.com' || host === 'instagr.am') return 'instagram';
  if (host === 'tiktok.com' || host.endsWith('.tiktok.com')) return 'tiktok';
  return null;
}

function metaContent(html: string, keys: string[]): string | null {
  for (const [tag] of html.matchAll(/<meta\b[^>]*>/gi)) {
    const key = tag.match(/(?:property|name)\s*=\s*["']([^"']+)["']/i)?.[1]?.toLowerCase();
    if (!key || !keys.includes(key)) continue;
    const content = tag.match(/content\s*=\s*"([^"]*)"|content\s*=\s*'([^']*)'/i);
    const value = content?.[1] ?? content?.[2];
    if (value?.trim()) return decodeEntities(value).trim();
  }
  return null;
}

/** TikTok answers its public embed address with the caption (as the title) and a still of the video. */
async function tiktokPost(url: URL): Promise<Post | null> {
  try {
    const response = await fetch(`https://www.tiktok.com/oembed?url=${encodeURIComponent(url.toString())}`, {
      signal: AbortSignal.timeout(10_000),
      headers: { accept: 'application/json' },
    });
    if (!response.ok) return null;
    const body = (await response.json()) as { title?: unknown; thumbnail_url?: unknown };
    const caption = typeof body.title === 'string' ? body.title.trim() : '';
    if (!caption) return null;
    return { caption, imageUrl: typeof body.thumbnail_url === 'string' ? body.thumbnail_url : null };
  } catch {
    return null;
  }
}

/**
 * Instagram puts a public post's caption in its sharing tags, but often shows servers its login page instead. Then
 * there is nothing to read.
 */
async function instagramPost(url: URL): Promise<Post | null> {
  let page: { html: string; finalUrl: string };
  try {
    page = await fetchPage(url);
  } catch {
    return null;
  }
  if (/\/accounts\/login/.test(page.finalUrl)) return null;
  const caption = metaContent(page.html, ['og:description', 'description', 'twitter:description']) ?? '';
  // Without a caption the tags only hold the account's name and numbers, which have no recipe
  if (caption.length < 40) return null;
  return { caption, imageUrl: metaContent(page.html, ['og:image', 'og:image:secure_url', 'twitter:image']) };
}

/** The post's caption and a still of it, or null when the platform doesn't show them. */
export function readPost(platform: Platform, url: URL): Promise<Post | null> {
  return platform === 'tiktok' ? tiktokPost(url) : instagramPost(url);
}

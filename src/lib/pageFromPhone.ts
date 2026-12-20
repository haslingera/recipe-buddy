// iOS and Android: the phone reads the recipe page itself before it asks the import (src/app/import+api.ts). Some
// sites (NYT Cooking, behind DataDome) turn away the server, which runs in a data centre, but not a phone on a home or
// mobile connection, and a site that turns away a plain download too gets a real browser inside the app
// (src/lib/pageReader.tsx). The web can't do this (a browser may not read other sites' pages), see pageFromPhone.web.ts.
import { Platform } from 'react-native';

import { readPageInBrowser } from './pageReader';
import { isChallenge } from './recipeImport/browserPage';
import { maxPageBytes, trimPage } from './recipeImport/trimPage';

const timeoutMs = 10_000;

// The phone's own browser, as the site would see it there; the app's default (okhttp, CFNetwork) is turned away at once
const userAgent =
  Platform.OS === 'ios'
    ? 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1'
    : 'Mozilla/5.0 (Linux; Android 14; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';

// Instagram and TikTok take their own way on the server (src/lib/recipeImport/social.ts)
const social = /(^|\.)(instagram\.com|instagr\.am|tiktok\.com)$/i;

/**
 * The page as the phone reads it: a plain download first (quick), then, if the site turned that away or it failed, in
 * the browser no one sees (src/lib/pageReader.tsx, a few seconds more). The import
 * uses it in place of reading the page on the server; `null` when the phone couldn't (the server then tries itself);
 * `undefined` when the phone doesn't try (posts, an address that isn't one).
 */
export async function pageFromPhone(address: string): Promise<{ html: string; finalUrl: string } | null | undefined> {
  let url: URL;
  try {
    url = new URL(address);
  } catch {
    return undefined;
  }
  if ((url.protocol !== 'https:' && url.protocol !== 'http:') || social.test(url.hostname)) return undefined;
  return (await download(url)) ?? (await readPageInBrowser(url.toString()));
}

/** The page by a plain download, or null. */
async function download(url: URL): Promise<{ html: string; finalUrl: string } | null> {
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), timeoutMs);
  try {
    const response = await fetch(url.toString(), {
      signal: abort.signal,
      headers: { 'user-agent': userAgent, accept: 'text/html,application/xhtml+xml', 'accept-language': 'en,de;q=0.8' },
    });
    if (!response.ok || !/html|xml/i.test(response.headers.get('content-type') ?? 'text/html')) return null;
    const text = await response.text();
    // A bot blocker's challenge can come with 200 too: then the browser has to read it
    if (isChallenge(text)) return null;
    const html = trimPage(text);
    // Bigger than the server takes: it reads the page itself, up to its limit
    if (!html || html.length > maxPageBytes) return null;
    return { html, finalUrl: response.url || url.toString() };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

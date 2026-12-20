// What the page reader (src/lib/pageReader.tsx) runs inside the page, and how it tells a bot blocker's challenge from
// the page. Pure, so the check is tested with `npm test`.

/**
 * A bot blocker's page in place of the site's: DataDome's "Please enable JS" (its script sets `dd={…}` and loads
 * captcha-delivery.com) or Cloudflare's "Just a moment". The page reader waits while one shows: in a real browser the
 * challenge usually solves itself and loads the page.
 */
export function isChallenge(html: string): boolean {
  if (/captcha-delivery\.com|geo\.captcha-delivery|var dd=\{/i.test(html)) return true;
  if (/challenges\.cloudflare\.com|cf-chl-|<title>\s*Just a moment/i.test(html)) return true;
  return false;
}

/**
 * A bot blocker that has turned this browser away for good, not a check it can pass: DataDome's block (`t: 'bv'` in
 * its `dd={…}`, "You have been blocked … we suspect that you're a robot"; NYT Cooking does this to the app's browser,
 * December 2026) or Cloudflare's "Sorry, you have been blocked". Nothing on the page lets the person through, so the
 * open page offers their own browser instead (`OpenPageSheet`), and the page reader stops waiting.
 */
export function hardBlocked(html: string): boolean {
  if (/captcha-delivery\.com/i.test(html) && /['"]t['"]\s*:\s*['"]bv['"]/.test(html)) return true;
  if (/Sorry, you have been blocked/i.test(html) && /cloudflare/i.test(html)) return true;
  return false;
}

/**
 * Runs in the page after each load: sends the page's HTML once it has its recipe data, or once it has been loaded for a
 * moment (pages that fill in their recipe with JavaScript), then again each second while it is still changing, until
 * it has sent a page with its recipe data (ads and live widgets would keep it sending, all on the app's JS thread).
 * The app decides what to take (`isChallenge`, the page reader's timeout).
 */
export const readerScript = `(function () {
  if (window.__recipeBuddyReader) return;
  window.__recipeBuddyReader = true;
  var started = Date.now();
  var sentLength = -1;
  function send() {
    var html = document.documentElement ? document.documentElement.outerHTML : '';
    if (html.length === sentLength) return;
    sentLength = html.length;
    window.ReactNativeWebView.postMessage(JSON.stringify({ url: location.href, html: html }));
  }
  var timer;
  function check() {
    var hasData = !!document.querySelector('script[type="application/ld+json"]');
    var settled = document.readyState === 'complete' && Date.now() - started > 1500;
    if (hasData || settled) send();
    // One more look a moment later for a fuller version, then quiet
    if (hasData && Date.now() - started > 3000) clearInterval(timer);
  }
  check();
  timer = setInterval(check, 1000);
})();
true;`;

/**
 * Whether the page in front of the person has a recipe RecipeBuddy can take: schema.org Recipe data (what the import
 * reads first), or, for a site without it, an ingredients heading with at least three lines under it. Until then the
 * open page's Import stays disabled (`OpenPageSheet`).
 */
export function recipeFound(html: string): boolean {
  if (isChallenge(html)) return false;
  for (const [, data] of html.matchAll(/<script\b[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
    if (/"@type"\s*:\s*(?:\[[^\]]*"Recipe"|"Recipe")/.test(data)) return true;
  }
  const heading = /<h[1-6]\b[^>]*>(?:\s|<[^>]*>)*(?:Ingredients|Zutaten)\b/gi;
  for (const match of html.matchAll(heading)) {
    const after = html.slice((match.index ?? 0) + match[0].length, (match.index ?? 0) + match[0].length + 6000);
    if ((after.match(/<li\b/gi) ?? []).length >= 3) return true;
  }
  return false;
}

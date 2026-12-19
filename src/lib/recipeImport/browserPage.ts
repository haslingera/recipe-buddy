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
 * Runs in the page after each load: sends the page's HTML once it has its recipe data, or once it has been loaded for a
 * moment (pages that fill in their recipe with JavaScript), then again every few seconds while it is still changing.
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
  function check() {
    var hasData = !!document.querySelector('script[type="application/ld+json"]');
    var settled = document.readyState === 'complete' && Date.now() - started > 1500;
    if (hasData || settled) send();
  }
  check();
  setInterval(check, 1000);
})();
true;`;

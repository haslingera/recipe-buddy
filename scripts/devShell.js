// Development only, used by metro.config.js: the dev server renders two pages on the server, a tab's page and any other,
// then answers every page with one of the two.
//
// Expo's dev server loads the whole app anew for each page it renders, keeps a copy per page (about 140 MB each, which
// filled the memory) and takes about a second for it. RecipeBuddy only renders an empty page on the server (`OpeningPage`
// in src/app/_layout.tsx), the same for every tab and the same for all other pages. The API routes go to Expo as always.
// The built web app is not touched by this.
//
// `DEV_RENDER_EVERY_PAGE=1 npx expo start --web` turns it off, for work on what the server renders
// (`OpeningPage`); otherwise a change to it shows after a restart.
/* global __dirname, Buffer */
const { existsSync } = require('node:fs');
const { join } = require('node:path');

/** As in src/app/_layout.tsx. */
const tabPaths = new Set(['/', '/cookbooks', '/groceries', '/settings']);

const routes = join(__dirname, '..', 'src', 'app');

/** Whether the request opens a page of the app in a browser: not a file, a bundle, one of Expo's own addresses or an API route. */
function opensPage(request) {
  if (request.method !== 'GET' || !(request.headers.accept ?? '').includes('text/html')) return false;
  let path;
  try {
    path = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
  } catch {
    return false;
  }
  if (/^\/(_|\.)/.test(path) || /\.[a-z0-9]+$/i.test(path) || /^\/(assets|node_modules|status|json|debugger)\b/.test(path)) return false;
  return !existsSync(join(routes, `${path.replace(/\/$/, '')}+api.ts`));
}

exports.onePageShell = (metroMiddleware) => {
  const shells = { tab: null, other: null };
  return (request, response, next) => {
    if (!opensPage(request)) return metroMiddleware(request, response, next);
    const kind = tabPaths.has(new URL(request.url, 'http://localhost').pathname.replace(/(.)\/$/, '$1')) ? 'tab' : 'other';
    if (shells[kind]) {
      response.writeHead(200, { 'content-type': 'text/html', 'cache-control': 'no-store' });
      response.end(shells[kind]);
      return undefined;
    }
    // The first of its kind: rendered by Expo as usual, and its HTML kept as it passes
    const chunks = [];
    const write = response.write.bind(response);
    const end = response.end.bind(response);
    const keep = (chunk, encoding) => {
      if (chunk && typeof chunk !== 'function') chunks.push(typeof chunk === 'string' ? Buffer.from(chunk, typeof encoding === 'string' ? encoding : 'utf8') : Buffer.from(chunk));
    };
    response.write = (chunk, ...rest) => {
      keep(chunk, rest[0]);
      return write(chunk, ...rest);
    };
    response.end = (chunk, ...rest) => {
      keep(chunk, rest[0]);
      const html = Buffer.concat(chunks);
      // Only a whole page: an error's page (a typo in the code) is not kept, so the next load tries again
      const plain = !response.getHeader('content-encoding');
      if (response.statusCode === 200 && plain && html.includes('entry.bundle') && html.includes('</html>')) shells[kind] = html;
      return end(chunk, ...rest);
    };
    return metroMiddleware(request, response, next);
  };
};

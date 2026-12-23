// Development only, used by metro.config.js: the dev server renders a page on the server once, then answers every other
// page with the same HTML.
//
// Expo's dev server loads the whole app anew for each page it renders, and keeps a copy per page (about 140 MB each,
// which filled the memory) and takes about a second for it. RecipeBuddy renders nothing on the server (`useInBrowser`
// in src/app/_layout.tsx), so every page's HTML is the same empty shell and all that work is for nothing. The API
// routes go to Expo as always. The built web app is not touched by this.
//
// `DEV_RENDER_EVERY_PAGE=1 npx expo start --web` turns it off, for work on what the server renders.
/* global __dirname, Buffer */
const { existsSync } = require('node:fs');
const { join } = require('node:path');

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
  let shell = null;
  return (request, response, next) => {
    if (!opensPage(request)) return metroMiddleware(request, response, next);
    if (shell) {
      response.writeHead(200, { 'content-type': 'text/html', 'cache-control': 'no-store' });
      response.end(shell);
      return undefined;
    }
    // The first page: rendered by Expo as usual, and its HTML kept as it passes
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
      if (response.statusCode === 200 && plain && html.includes('entry.bundle') && html.includes('</html>')) shell = html;
      return end(chunk, ...rest);
    };
    return metroMiddleware(request, response, next);
  };
};

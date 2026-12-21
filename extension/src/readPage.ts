// What the extension reads off the page in front of the person. Both functions run inside that page
// (`chrome.scripting.executeScript`), so each is whole in itself: nothing from outside it, not even a constant.

export type ReadPage = { url: string; html: string };

/**
 * The page as the import needs it: its recipe data (schema.org JSON-LD), its title, the pictures it names for sharing
 * and its text, without scripts, menus, forms or anything typed into them. At most 200,000 characters, which is what
 * the app takes (`src/lib/extensionHandoff.ts`). Null for what isn't a web page, like a PDF.
 */
export function readPage(): ReadPage | null {
  if (!/html/i.test(document.contentType) || !document.body) return null;
  const limit = 199_000;
  const page = document.implementation.createHTMLDocument(document.title);
  if (document.documentElement.lang) page.documentElement.lang = document.documentElement.lang;

  for (const meta of document.querySelectorAll('meta[property], meta[name]')) {
    const key = (meta.getAttribute('property') ?? meta.getAttribute('name') ?? '').toLowerCase();
    if (!/^(og:(image|title|site_name)(:.*)?|twitter:image(:src)?|description)$/.test(key)) continue;
    const copy = page.createElement('meta');
    copy.setAttribute('property', key);
    copy.setAttribute('content', (meta.getAttribute('content') ?? '').slice(0, 2000));
    page.head.append(copy);
  }

  // Reviews can be longer than the recipe, and the import never reads them
  const withoutReviews = (key: string, value: unknown) => (/^(reviews?|comments?|aggregateRating)$/.test(key) ? undefined : value);
  for (const script of document.querySelectorAll('script[type*="ld+json" i]')) {
    const source = script.textContent ?? '';
    if (!source.includes('Recipe')) continue;
    const copy = page.createElement('script');
    copy.type = 'application/ld+json';
    try {
      copy.textContent = JSON.stringify(JSON.parse(source), withoutReviews).replace(/</g, '\\u003c');
    } catch {
      // Not quite JSON, which some sites' data isn't: the import has its own ways to read it
      copy.textContent = source;
    }
    if (copy.textContent.length < limit) page.head.append(copy);
  }

  // Copied into a document of its own, where nothing of it runs and the person's page stays as it is
  const body = page.importNode(document.body, true);
  for (const element of body.querySelectorAll('script, style, noscript, svg, nav, footer, header, form, iframe, aside, template, dialog, button, input, select, textarea, video, audio, canvas')) element.remove();
  const kept = ['src', 'srcset', 'data-src', 'data-srcset', 'data-lazy-src', 'data-lazy-srcset', 'data-orig-file', 'width', 'height', 'class'];
  for (const element of [body, ...body.querySelectorAll('*')]) {
    for (const name of element.getAttributeNames()) {
      const value = element.getAttribute(name) ?? '';
      if (element.tagName !== 'IMG' || !kept.includes(name) || value.startsWith('data:')) element.removeAttribute(name);
    }
  }

  const head = `<!DOCTYPE html><html lang="${page.documentElement.lang.replace(/[^\w-]/g, '')}">${page.head.outerHTML}`;
  const room = Math.max(0, limit - head.length);
  const text = body.innerHTML.replace(/<!--[\s\S]*?-->/g, '').replace(/\s+/g, ' ').slice(0, room).replace(/<[^>]*$/, '');
  const html = head.length > limit ? `<!DOCTYPE html><html><body>${text}` : `${head}<body>${text}</body></html>`;

  const address = location.href.replace(/#.*$/, '');
  return { url: address.length <= 2048 ? address : location.origin + location.pathname, html };
}

/** Whether the page has recipe data, for the hat on the icon: nothing of the page is kept or sent. */
export function hasRecipeData(): boolean {
  return Array.from(document.querySelectorAll('script[type*="ld+json" i]')).some((script) =>
    /"@type"\s*:\s*(?:\[[^\]]*"Recipe"|"Recipe")/.test(script.textContent ?? ''),
  );
}

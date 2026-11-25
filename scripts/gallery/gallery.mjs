// The contact sheet: one section per page, one column per viewport width, next to each other.

const escape = (text) => text.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

export function renderGallery({ pages, viewports, shots }) {
  const sections = pages
    .map((page) => {
      const figures = viewports
        .map((viewport) => {
          const shot = shots.find((s) => s.page === page.name && s.viewport === viewport.name);
          if (!shot) return '';
          return `<figure style="--w:${viewport.width}"><figcaption>${escape(viewport.label)} <span>${viewport.width}px</span></figcaption>
<a href="${shot.file}"><img src="${shot.file}" alt="${escape(page.label)}, ${escape(viewport.label)}" loading="lazy"></a></figure>`;
        })
        .join('\n');
      return `<section id="${page.name}"><h2>${escape(page.label)} <code>${escape(page.path)}</code></h2><div class="row">${figures}</div></section>`;
    })
    .join('\n');
  const nav = pages.map((page) => `<a href="#${page.name}">${escape(page.label)}</a>`).join('');

  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>RecipeBuddy screenshots</title>
<style>
  :root { --scale: .5; color-scheme: light dark; font: 15px/1.4 system-ui, sans-serif; }
  body { margin: 0; padding: 16px; background: Canvas; color: CanvasText; }
  header { position: sticky; top: 0; z-index: 1; background: Canvas; padding-bottom: 8px; }
  h1 { margin: 0 0 8px; font-size: 20px; }
  nav { display: flex; gap: 6px 12px; flex-wrap: wrap; font-size: 13px; }
  label { display: block; margin-top: 8px; font-size: 13px; }
  h2 { font-size: 16px; margin: 32px 0 8px; } h2 code { font-weight: 400; opacity: .6; font-size: 13px; }
  .row { display: flex; gap: 16px; align-items: flex-start; overflow-x: auto; padding-bottom: 12px; }
  figure { margin: 0; flex: none; width: calc(var(--w) * 1px * var(--scale)); }
  figcaption { font-size: 12px; margin-bottom: 4px; white-space: nowrap; } figcaption span { opacity: .6; }
  img { display: block; width: 100%; height: auto; border: 1px solid #8884; border-radius: 4px; }
</style></head><body>
<header><h1>RecipeBuddy screenshots</h1><nav>${nav}</nav>
<label>Size <input type="range" min="0.2" max="1" step="0.05" value="0.5" oninput="document.documentElement.style.setProperty('--scale', this.value)"></label></header>
${sections}
</body></html>
`;
}

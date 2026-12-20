// A made-up recipe site for the web's stand-in of `WebWindow` (the catalog and the screen atlas, which can't open a
// real site): first behind its login, then with the recipe. Its words are the atlas's lemon pasta.

const style = `<style>
body{margin:0;font-family:Georgia,serif;color:#222;background:#fff}
.mast{display:flex;justify-content:space-between;align-items:center;padding:10px 14px;border-bottom:1px solid #ddd;font-weight:600;font-size:18px}
.mast span{font:12px Arial,sans-serif;color:#666}
.hero{height:130px;margin:12px 14px;border-radius:4px;background:linear-gradient(135deg,#f3e3a0,#d8b54a 55%,#8a7a2e)}
h1{font-size:21px;line-height:1.2;padding:0 14px;margin:0}
.by{font:12px Arial,sans-serif;color:#777;padding:4px 14px 10px}
.lines{padding:0 14px}.lines i{display:block;height:9px;background:#e7e7e7;border-radius:3px;margin:8px 0}
.wall{margin:10px 14px;border:1px solid #ddd;border-radius:6px;padding:14px;font:14px Arial,sans-serif;box-shadow:0 4px 18px rgba(0,0,0,.08)}
.wall b{font-size:17px;display:block;margin-bottom:6px;font-family:Georgia,serif}
.wall input{width:100%;box-sizing:border-box;height:36px;border:1px solid #bbb;border-radius:4px;padding:0 8px;font:16px Arial;margin:6px 0}
.wall button{width:100%;height:38px;border:0;border-radius:4px;background:#222;color:#fff;font:600 14px Arial}
section{font:14px/1.6 Arial,sans-serif;padding:0 14px}
h2{font:600 16px Georgia,serif;margin:10px 0 4px}
ul{margin:0;padding-left:18px}
</style>`;

const data = JSON.stringify({
  '@context': 'https://schema.org',
  '@type': 'Recipe',
  name: 'Lemon pasta with ricotta',
  recipeIngredient: ['200 g spaghetti', '1 lemon', '125 g ricotta', '2 tbsp olive oil'],
  recipeInstructions: 'Cook the spaghetti. Stir the ricotta with lemon zest and juice, then toss with the pasta.',
});

/**
 * A bot blocker's page that turned the app's browser away for good, as NYT Cooking's DataDome does (made up, with the
 * `t: 'bv'` that `hardBlocked` reads; in the web's sandboxed frame its script never runs).
 */
export function atlasBlockedPage(): string {
  return `<!DOCTYPE html><html><head><meta charset="utf-8">${style}<script type="text/plain">var dd={'rt':'c','t':'bv','host':'geo.captcha-delivery.com'}</script></head><body><div class="mast">Kitchen Journal</div><section style="text-align:center;padding:40px 22px"><h1 style="padding:0;font-weight:400">You have been blocked because we suspect that you're a robot.</h1><p style="color:#666">Having trouble? Contact support.</p></section></body></html>`;
}

/** The page behind its login (`found` false), or with its recipe and the recipe data the import reads. */
export function atlasPage(found: boolean): string {
  const head = `<div class="mast">Kitchen Journal<span>${found ? 'Account' : 'Log in'}</span></div><div class="hero"></div><h1>Lemon pasta with ricotta</h1><div class="by">By M. Rivera · 20 minutes</div>`;
  const body = found
    ? `<section><h2>Ingredients</h2><ul><li>200 g spaghetti</li><li>1 lemon</li><li>125 g ricotta</li><li>2 tbsp olive oil</li></ul><h2>Preparation</h2>Cook the spaghetti. Stir the ricotta with the lemon's zest and juice, then toss with the pasta and a splash of its water.</section>`
    : `<div class="lines"><i></i><i style="width:80%"></i></div><div class="wall"><b>Log in to keep reading</b>Subscribers see every recipe.<input value="sam@example.com"><button>Log in</button></div>`;
  return `<!DOCTYPE html><html><head><meta charset="utf-8">${style}${found ? `<script type="application/ld+json">${data}</script>` : ''}</head><body>${head}${body}</body></html>`;
}

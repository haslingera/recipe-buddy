// Run with `npm test`. Checks the JSON-LD reader of the link import against typical shapes of recipe pages.
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { test } from 'node:test';

register('./tsResolve.mjs', import.meta.url);
const { parseDuration, recipeFromJsonLd } = await import('../src/lib/recipeImport/jsonLd.ts');
const { pageImage } = await import('../src/lib/recipeImport/page.ts');
const { draftFromModelAnswer } = await import('../src/lib/recipeImport/llm.ts');

const page = (json) => `<html><head><script type="application/ld+json">${JSON.stringify(json)}</script></head><body></body></html>`;
const url = 'https://example.com/recipes/lemon-pasta';

test('durations', () => {
  assert.equal(parseDuration('PT15M'), 15);
  assert.equal(parseDuration('PT1H30M'), 90);
  assert.equal(parseDuration('P0DT45M'), 45);
  assert.equal(parseDuration('PT0M'), null);
  assert.equal(parseDuration('15 minutes'), null);
  assert.equal(parseDuration(undefined), null);
});

test('a plain recipe', () => {
  const draft = recipeFromJsonLd(
    page({
      '@context': 'https://schema.org',
      '@type': 'Recipe',
      name: 'Lemon pasta &amp; parmesan',
      description: '<p>Quick and <b>bright</b>.</p>',
      recipeYield: ['2', '2 servings'],
      prepTime: 'PT10M',
      cookTime: 'PT15M',
      recipeIngredient: ['200 g spaghetti', ' 1 lemon ', '2&nbsp;tbsp olive oil'],
      recipeInstructions: [
        { '@type': 'HowToStep', text: 'Cook the spaghetti.' },
        { '@type': 'HowToStep', text: 'Toss with the sauce.' },
      ],
      image: ['/photos/pasta.jpg'],
    }),
    url,
  );
  assert.deepEqual(draft, {
    title: 'Lemon pasta & parmesan',
    description: 'Quick and bright.',
    servings: 2,
    prepTime: 10,
    cookTime: 15,
    ingredients: ['200 g spaghetti', '1 lemon', '2 tbsp olive oil'],
    steps: ['Cook the spaghetti.', 'Toss with the sauce.'],
    imageUrl: 'https://example.com/photos/pasta.jpg',
  });
});

test('a recipe inside @graph, with sections and an image object', () => {
  const draft = recipeFromJsonLd(
    page({
      '@graph': [
        { '@type': 'WebSite', name: 'Example Kitchen' },
        {
          '@type': ['Recipe', 'Thing'],
          name: 'Soup',
          totalTime: 'PT40M',
          recipeYield: 'Serves 4-6',
          recipeIngredient: ['1 onion'],
          recipeInstructions: [
            { '@type': 'HowToSection', name: 'Base', itemListElement: [{ '@type': 'HowToStep', text: 'Fry the onion.' }] },
            { '@type': 'HowToSection', name: 'Finish', itemListElement: [{ '@type': 'HowToStep', text: 'Add water.' }] },
          ],
          image: { '@type': 'ImageObject', url: 'https://cdn.example.com/soup.jpg' },
        },
      ],
    }),
    url,
  );
  assert.equal(draft?.title, 'Soup');
  assert.equal(draft?.servings, 4);
  assert.equal(draft?.prepTime, null);
  assert.equal(draft?.cookTime, 40);
  assert.deepEqual(draft?.steps, ['Fry the onion.', 'Add water.']);
  assert.equal(draft?.imageUrl, 'https://cdn.example.com/soup.jpg');
});

test('instructions as one text with numbered lines', () => {
  const draft = recipeFromJsonLd(
    page({ '@type': 'Recipe', name: 'Toast', recipeIngredient: ['bread'], recipeInstructions: '1. Slice the bread.\n2. Toast it.' }),
    url,
  );
  assert.deepEqual(draft?.steps, ['Slice the bread.', 'Toast it.']);
});

test('the second block holds the recipe, the first is broken', () => {
  const html =
    '<script type="application/ld+json">{ broken</script>' +
    page({ '@type': 'Recipe', name: 'Egg', recipeIngredient: ['1 egg'], recipeInstructions: ['Boil it.'] });
  assert.equal(recipeFromJsonLd(html, url)?.title, 'Egg');
});

test('no recipe, or an empty one', () => {
  assert.equal(recipeFromJsonLd('<html><body>Hello</body></html>', url), null);
  assert.equal(recipeFromJsonLd(page({ '@type': 'Article', name: 'News' }), url), null);
  assert.equal(recipeFromJsonLd(page({ '@type': 'Recipe', name: 'Nothing here' }), url), null);
});

test('an image address that is not http(s) is dropped', () => {
  const draft = recipeFromJsonLd(
    page({ '@type': 'Recipe', name: 'A', recipeIngredient: ['x'], image: 'javascript:alert(1)' }),
    url,
  );
  assert.equal(draft?.imageUrl, null);
});

test('the page photo: sharing tags first, then the first large photo of the content', () => {
  assert.equal(
    pageImage('<meta content="/a.jpg" property="og:image"><img src="/b.jpg" width="800">', url),
    'https://example.com/a.jpg',
  );
  assert.equal(pageImage('<meta name="twitter:image" content="https://cdn.example.com/t.jpg">', url), 'https://cdn.example.com/t.jpg');
  const content =
    '<header><img src="/logo.png" width="400"></header>' +
    '<img src="/wp-content/uploads/avatar-gloria.jpg" width="400">' +
    '<img src="/thumb.jpg" width="150" height="150">' +
    '<img class="lazyload" src="data:image/gif;base64,R0l" data-lazy-src="/wp-content/uploads/fisolengulasch.jpg" width="1200" height="800">';
  assert.equal(pageImage(content, url), 'https://example.com/wp-content/uploads/fisolengulasch.jpg');
  assert.equal(pageImage('<img srcset="/s-800.jpg 800w, /s-1600.jpg 1600w" alt="">', url), 'https://example.com/s-800.jpg');
  assert.equal(pageImage('<p>No pictures</p>', url), null);
});

test("the model's answer: a total time alone becomes the cooking time", () => {
  const answer = (times) =>
    JSON.stringify({ found: true, title: 'Fisolengulasch', ingredients: ['500 g Fisolen'], steps: ['Kochen.'], ...times });
  const onlyTotal = draftFromModelAnswer(answer({ prepTime: null, cookTime: null, totalTime: 30 }), null);
  assert.equal(onlyTotal?.prepTime, null);
  assert.equal(onlyTotal?.cookTime, 30);
  const both = draftFromModelAnswer(answer({ prepTime: 10, cookTime: 20, totalTime: 30 }), null);
  assert.deepEqual([both?.prepTime, both?.cookTime], [10, 20]);
  const prepOnly = draftFromModelAnswer(answer({ prepTime: 15, cookTime: null, totalTime: 45 }), null);
  assert.deepEqual([prepOnly?.prepTime, prepOnly?.cookTime], [15, null]);
  assert.equal(draftFromModelAnswer('{"found": false}', null), null);
  assert.equal(draftFromModelAnswer('not json', null), null);
});

test('Instagram and TikTok links are told apart from websites', async () => {
  const { socialPlatform } = await import('../src/lib/recipeImport/social.ts');
  const platform = (address) => socialPlatform(new URL(address));
  assert.equal(platform('https://www.instagram.com/reel/C8abc123/'), 'instagram');
  assert.equal(platform('https://instagram.com/p/C8abc123/'), 'instagram');
  assert.equal(platform('https://www.tiktok.com/@cook/video/7312345678901234567'), 'tiktok');
  assert.equal(platform('https://vm.tiktok.com/ZMabc/'), 'tiktok');
  assert.equal(platform('https://www.glorreiche-familienkueche.com/recipe/fisolengulasch/'), null);
  assert.equal(platform('https://notinstagram.com/p/1'), null);
});

test('a source that is a website can be opened', async () => {
  const { sourceLink } = await import('../src/lib/source.ts');
  assert.equal(sourceLink('example.com', 'https://www.example.com/pasta'), 'https://www.example.com/pasta');
  assert.equal(sourceLink('glorreiche-familienkueche.com', null), 'https://glorreiche-familienkueche.com');
  assert.equal(sourceLink('www.example.com/pasta', null), 'https://www.example.com/pasta');
  assert.equal(sourceLink('https://example.com/a', null), 'https://example.com/a');
  assert.equal(sourceLink("Grandma's cookbook, p. 12", null), null);
  assert.equal(sourceLink('Chefkoch', null), null);
  assert.equal(sourceLink('Dr. Oetker Backbuch', null), null);
  assert.equal(sourceLink(null, null), null);
  assert.equal(sourceLink('My notes', 'javascript:alert(1)'), null);
});

test('an ingredient line: a range after the amount, and spaces before commas', async () => {
  const { splitRangeEnd, tidyName } = await import('../src/lib/ingredientText.ts');
  assert.deepEqual(splitRangeEnd(' -3 EL Tomatemark'), { end: '3', rest: ' EL Tomatemark' });
  assert.deepEqual(splitRangeEnd('–4 Zehen Knoblauch'), { end: '4', rest: ' Zehen Knoblauch' });
  assert.deepEqual(splitRangeEnd(' - 1/2 TL Salz'), { end: '1/2', rest: ' TL Salz' });
  assert.deepEqual(splitRangeEnd('-1,5 kg Mehl'), { end: '1,5', rest: ' kg Mehl' });
  assert.equal(splitRangeEnd(' Eier'), null);
  assert.equal(splitRangeEnd('-Minuten-Ei'), null);
  assert.equal(tidyName('Fisolen , TK'), 'Fisolen, TK');
  assert.equal(tidyName('Salz  &  Pfeffer ; nach Geschmack'), 'Salz & Pfeffer; nach Geschmack');
});

// Run with `npm test`. Checks the JSON-LD reader of the link import against typical shapes of recipe pages.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { parseDuration, recipeFromJsonLd } from '../src/lib/recipeImport/jsonLd.ts';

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

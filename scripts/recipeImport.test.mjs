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
  // Photos may show only a page of steps, without the title: kept there, not for a web page
  const stepsOnly = '{"found": true, "title": "", "ingredients": [], "steps": ["Add the beans.", "Stir in the parsley."]}';
  assert.equal(draftFromModelAnswer(stepsOnly, null), null);
  assert.deepEqual(draftFromModelAnswer(stepsOnly, null, true)?.steps, ['Add the beans.', 'Stir in the parsley.']);
  assert.equal(draftFromModelAnswer('{"found": true, "title": "", "ingredients": [], "steps": []}', null, true), null);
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
  assert.deepEqual(splitRangeEnd(' to 3 tablespoons parsley'), { end: '3', rest: ' tablespoons parsley' });
  assert.deepEqual(splitRangeEnd(' bis 3 EL Petersilie'), { end: '3', rest: ' EL Petersilie' });
  assert.deepEqual(splitRangeEnd(' to 2½ cups stock'), { end: '2½', rest: ' cups stock' });
  assert.equal(splitRangeEnd(' to 2-inch piece ginger'), null);
  assert.equal(splitRangeEnd(' to 1 1/2-inch piece ginger'), null);
  assert.equal(splitRangeEnd(' tomatoes'), null);
  assert.equal(splitRangeEnd(' Eier'), null);
  assert.equal(splitRangeEnd('-Minuten-Ei'), null);
  assert.equal(tidyName('Fisolen , TK'), 'Fisolen, TK');
  assert.equal(tidyName('Salz  &  Pfeffer ; nach Geschmack'), 'Salz & Pfeffer; nach Geschmack');
});

const { dishFromModelAnswer, photosFromBody } = await import('../src/lib/recipeImport/photos.ts');
const { coverRect } = await import('../src/lib/coverRect.ts');

test('the dish on a photo', () => {
  const answer = (dish) => JSON.stringify({ found: true, title: 'Tarte', ingredients: ['1 egg'], steps: ['Bake.'], dish });
  assert.deepEqual(dishFromModelAnswer(answer({ photo: 2, box: [100, 200, 600, 900] }), 2), { photo: 1, top: 100, left: 200, bottom: 600, right: 900 });
  // Kept inside the photo
  assert.deepEqual(dishFromModelAnswer(answer({ photo: 1, box: [-20, 0, 500, 1200] }), 1), { photo: 0, top: 0, left: 0, bottom: 500, right: 1000 });
  assert.equal(dishFromModelAnswer(answer(null), 1), null);
  assert.equal(dishFromModelAnswer(answer({ photo: 3, box: [0, 0, 500, 500] }), 2), null, 'no such photo');
  assert.equal(dishFromModelAnswer(answer({ photo: 1, box: [0, 0, 50, 50] }), 1), null, 'too small');
  assert.equal(dishFromModelAnswer(answer({ photo: 1, box: [0, 0, 500] }), 1), null, 'not a box');
  assert.equal(dishFromModelAnswer('not json', 1), null);
});

test('photos in a request', () => {
  const photo = 'A'.repeat(200);
  assert.deepEqual(photosFromBody({ photos: [photo, photo] }), [{ data: photo, pdf: false }, { data: photo, pdf: false }]);
  assert.deepEqual(photosFromBody({ photos: [photo, { pdf: photo }] }), [{ data: photo, pdf: false }, { data: photo, pdf: true }], 'a PDF among the photos');
  assert.equal(photosFromBody({ photos: [{ pdf: 'x' }] }), null, 'a PDF too short to be one');
  assert.equal(photosFromBody({ photos: [{ pdf: photo.repeat(70_000) }] }), null, 'a PDF over 10 MB');
  assert.equal(photosFromBody({ photos: Array(5).fill({ pdf: photo }) }), null, 'more than 4 PDFs');
  const sixMegabytes = 'A'.repeat(8_000_000);
  assert.equal(photosFromBody({ photos: [{ pdf: sixMegabytes }] })?.length, 1);
  assert.equal(photosFromBody({ photos: [{ pdf: sixMegabytes }, { pdf: sixMegabytes }] }), null, 'PDFs over 10 MB together');
  assert.equal(photosFromBody({ photos: [{ image: photo }] }), null);
  assert.equal(photosFromBody({ photos: [] }), null);
  assert.equal(photosFromBody({ photos: Array(16).fill(photo) })?.length, 16, 'a long screenshot comes in pieces');
  assert.equal(photosFromBody({ photos: Array(17).fill(photo) }), null, 'more than 4 photos of 4 pieces');
  assert.equal(photosFromBody({ photos: ['data:image/jpeg;base64,' + photo] }), null, 'raw base64 only');
  assert.equal(photosFromBody({ photos: [42] }), null);
  assert.equal(photosFromBody(null), null);
});

test('the cover cut out around the dish', () => {
  // A wide box grows in height to 4:3 around its middle
  assert.deepEqual(coverRect({ top: 0.4, left: 0.2, bottom: 0.5, right: 0.6 }, 1000, 1000, 4 / 3), { x: 200, y: 300, width: 400, height: 300 });
  // A tall box grows in width
  assert.deepEqual(coverRect({ top: 0.1, left: 0.4, bottom: 0.4, right: 0.5 }, 1000, 1000, 4 / 3), { x: 250, y: 100, width: 400, height: 300 });
  // Near the edge it moves inside the photo
  assert.deepEqual(coverRect({ top: 0, left: 0.8, bottom: 0.3, right: 1 }, 1000, 1000, 4 / 3), { x: 600, y: 0, width: 400, height: 300 });
  // Larger than the photo: shrinks to fit, keeping 4:3
  const whole = coverRect({ top: 0, left: 0, bottom: 1, right: 1 }, 1500, 2000, 4 / 3);
  assert.deepEqual(whole, { x: 0, y: 438, width: 1500, height: 1125 });
});

const { convertAmount, roundAmount } = await import('../src/lib/unitConversion.ts');

test('converting units', () => {
  assert.deepEqual(convertAmount(2, 'cup', 'metric'), { amount: 475, unit: 'ml' });
  assert.deepEqual(convertAmount(2, 'oz', 'metric'), { amount: 55, unit: 'g' });
  assert.deepEqual(convertAmount(3, 'lb', 'metric'), { amount: 1.25, unit: 'kg' });
  assert.deepEqual(convertAmount(5, 'cup', 'metric'), { amount: 1.25, unit: 'l' });
  assert.equal(convertAmount(200, 'g', 'metric'), null, 'already metric');
  assert.equal(convertAmount(2, 'tbsp', 'metric'), null, 'spoons stay');
  assert.deepEqual(convertAmount(200, 'g', 'us'), { amount: 7, unit: 'oz' });
  assert.deepEqual(convertAmount(1, 'kg', 'us'), { amount: 2.25, unit: 'lb' });
  assert.deepEqual(convertAmount(250, 'ml', 'us'), { amount: 1, unit: 'cup' });
  assert.deepEqual(convertAmount(30, 'ml', 'us'), { amount: 2, unit: 'tbsp' });
  assert.deepEqual(convertAmount(5, 'ml', 'us'), { amount: 1, unit: 'tsp' });
  assert.equal(convertAmount(2, 'cup', 'us'), null, 'already US');
  assert.equal(convertAmount(2, 'cup', 'written'), null);
  assert.equal(convertAmount(1, 'piece', 'metric'), null);
  assert.equal(roundAmount(0.01, 'g'), 0.25);
  assert.equal(roundAmount(473.2, 'ml'), 475);
});

const { gramsPerCup } = await import('../src/lib/cupWeights.ts');

test('cups of dry foods in grams', () => {
  assert.deepEqual(convertAmount(1, 'cup', 'metric', 'lentils, washed and picked over'), { amount: 190, unit: 'g' });
  assert.deepEqual(convertAmount(0.5, 'cup', 'metric', 'packed brown sugar'), { amount: 110, unit: 'g' });
  assert.deepEqual(convertAmount(2, 'cup', 'metric', 'all-purpose flour (spooned)'), { amount: 250, unit: 'g' });
  assert.deepEqual(convertAmount(10, 'cup', 'metric', 'flour'), { amount: 1.25, unit: 'kg' });
  assert.deepEqual(convertAmount(1, 'cup', 'metric', 'rice milk'), { amount: 235, unit: 'ml' }, 'a liquid stays a volume');
  assert.deepEqual(convertAmount(1, 'cup', 'metric', 'water'), { amount: 235, unit: 'ml' });
  assert.deepEqual(convertAmount(1, 'cup', 'metric'), { amount: 235, unit: 'ml' }, 'no name, as before');
  assert.equal(convertAmount(1, 'cup', 'us', 'flour'), null, 'already US');
  assert.equal(convertAmount(2, 'tbsp', 'metric', 'flour'), null, 'spoons stay');
  assert.equal(gramsPerCup('sugar snap peas'), null);
  assert.equal(gramsPerCup('peanut oil'), null);
  assert.equal(gramsPerCup('cooked rice'), null, 'cooked weighs differently');
  assert.equal(gramsPerCup('chopped onion'), null);
  assert.equal(gramsPerCup('powdered sugar'), 120);
  assert.equal(gramsPerCup('peanut butter'), 260);
  assert.equal(gramsPerCup('unsalted butter, softened'), 225);
  assert.equal(gramsPerCup('Weizenmehl Type 405'), 125);
  assert.equal(gramsPerCup('lentils and rice'), 185, 'the last word is the thing');
  assert.equal(gramsPerCup('Weizenmehl'), 125);
  assert.equal(gramsPerCup('Rote Linsen'), 190);
  assert.equal(gramsPerCup('Basmatireis'), 185);
  assert.equal(gramsPerCup('Puderzucker'), 120);
  assert.equal(gramsPerCup('Reismilch'), null);
});

const { cookbooksInOrder, fold, matchesCookbook, matchesRecipe, searchWords } = await import('../src/lib/search.ts');
const { addTags, allTags, changeTag, cleanTag, revertTagChanges, tagCounts, tagSuggestions, tagsIn } = await import('../src/lib/tags.ts');
const { cardStamp, shownIn } = await import('../src/lib/translation.ts');

test('searching recipes', () => {
  const recipe = {
    title: 'Pasta al limone',
    description: 'Mit Crème fraîche',
    ingredients: [{ id: '1', amount: 1, unit: '', name: 'Zitronensaft' }, { id: '2', amount: 200, unit: 'g', name: 'Spaghetti' }],
    tags: ['quick', 'pasta'],
  };
  assert.equal(fold('Crème Fraîche Straße'), 'creme fraiche strasse');
  assert.deepEqual(searchWords('  Zitrone  pasta '), ['zitrone', 'pasta']);
  assert.ok(matchesRecipe(recipe, searchWords('zitrone')), 'part of an ingredient');
  assert.ok(matchesRecipe(recipe, searchWords('creme')), 'description, without accents');
  assert.ok(matchesRecipe(recipe, searchWords('quick spaghetti')), 'every word somewhere');
  assert.ok(!matchesRecipe(recipe, searchWords('zitrone risotto')), 'one word missing');
  assert.ok(matchesRecipe(recipe, []), 'no search');
});

const { activeFilters, filterSentence, fitsFilters, indexIngredients, ingredientKey, ingredientName, noFilters, offeredIngredients } = await import('../src/lib/recipeFilters.ts');

const filterRecipe = (id, names, more = {}) => ({
  id, rating: null, prepTime: null, cookTime: null, tags: [], ingredients: names.map((name, index) => ({ id: `${id}${index}`, amount: 1, unit: '', name })), ...more,
});

test('an ingredient counts the same however it is written', () => {
  assert.equal(ingredientName('butter, soft'), 'butter');
  assert.equal(ingredientName('Tomaten (geschält)'), 'Tomaten');
  assert.equal(ingredientName('(optional)'), '(optional)');
  assert.equal(ingredientKey('egg', 'en'), ingredientKey('Eggs, beaten', 'en'));
  assert.equal(ingredientKey('tomato', 'en'), ingredientKey('tomatoes', 'en'));
  assert.equal(ingredientKey('zucchini', 'en'), ingredientKey('courgettes', 'en'), 'its other name');
  assert.equal(ingredientKey('Ei', 'de'), ingredientKey('Eier', 'de'));
  assert.equal(ingredientKey('Zwiebel', 'de'), ingredientKey('Zwiebeln', 'de'));
  assert.equal(ingredientKey('Apfel', 'de'), ingredientKey('Äpfel', 'de'));
  assert.notEqual(ingredientKey('butter', 'en'), ingredientKey('butter beans', 'en'));
  assert.notEqual(ingredientKey('pepper', 'en'), ingredientKey('peppers', 'en'), 'the spice and the vegetable');
  assert.equal(ingredientKey('Sumach', 'de'), 'sumach', 'not in the dictionary');
  for (const [language, one, other] of [
    ['en', 'cucumber', 'cucumbers'], ['en', 'aubergine', 'eggplants'], ['en', 'chili', 'chillies'], ['en', 'garlic', 'garlic cloves'], ['en', 'pickle', 'pickles'],
    ['de', 'Gurke', 'Gurken'], ['de', 'Kürbis', 'Kürbisse'], ['de', 'Chili', 'Chilischote'], ['de', 'Knoblauch', 'Knoblauchzehen'], ['de', 'Paprika', 'Paprikaschote'],
    ['de', 'Milch', 'Milch 3,5 %'], ['de', 'Milch', 'Milch (1,5 % Fett)'],
  ]) {
    assert.equal(ingredientKey(one, language), ingredientKey(other, language), `${one} and ${other}`);
  }
  for (const [language, one, other] of [
    ['en', 'squash', 'cordial'], ['en', 'pickle', 'chutney'], ['en', 'cloves', 'garlic cloves'], ['de', 'Ei', 'Eis'], ['de', 'Reis', 'Eis'], ['de', 'Paprika', 'Paprikapulver'],
  ]) {
    assert.notEqual(ingredientKey(one, language), ingredientKey(other, language), `${one} is not ${other}`);
  }
});

test('the ingredients offered to filter by', () => {
  const { all, byRecipe } = indexIngredients(
    [
      filterRecipe('a', ['egg', 'salt', 'garlic, crushed', 'olive oil']),
      filterRecipe('b', ['eggs', 'salt', 'garlic', 'garlic (more)']),
      filterRecipe('c', ['eggs', 'water', 'wild garlic', 'flaky salt', 'apple juice']),
    ],
    'en',
  );
  assert.equal(all[0].name, 'eggs', 'the most used, as most write it');
  assert.ok(byRecipe.get('a').has(ingredientKey('eggs', 'en')));
  assert.deepEqual(offeredIngredients(all, '', 'en').map(({ name }) => name), ['eggs', 'garlic', 'apple juice', 'olive oil', 'wild garlic'], 'without salt and water');
  assert.deepEqual(offeredIngredients(all, 'GAR', 'en').map(({ name }) => name), ['garlic', 'wild garlic'], 'what starts with it first');
  assert.deepEqual(offeredIngredients(all, 'salt', 'en').map(({ name }) => name), ['salt', 'flaky salt'], 'salt once it is typed');
  assert.deepEqual(offeredIngredients(all, 'lic', 'en'), [], 'not from the middle of a word');
});

test('filtering recipes', () => {
  const recipe = filterRecipe('a', ['1 egg', 'butter, soft'], { rating: 4, prepTime: 10, cookTime: 20, tags: ['quick', 'veggie'] });
  const plain = filterRecipe('b', ['butter beans']);
  const { all, byRecipe } = indexIngredients([recipe, plain], 'en');
  const fits = (which, filters) => fitsFilters(which, { ...noFilters, ...filters }, byRecipe);
  assert.ok(fits(plain, {}), 'nothing chosen');
  assert.ok(fits(recipe, { stars: 4 }));
  assert.ok(fits(recipe, { stars: 3 }), 'or more');
  assert.ok(!fits(recipe, { stars: 5 }));
  assert.ok(!fits(plain, { stars: 1 }), 'not rated');
  assert.ok(fits(recipe, { minutes: 30 }), 'both times together');
  assert.ok(!fits({ ...recipe, cookTime: 21 }, { minutes: 30 }));
  assert.ok(!fits(plain, { minutes: 60 }), 'no time given');
  assert.ok(fits(recipe, { tags: ['quick', 'veggie'] }));
  assert.ok(!fits(recipe, { tags: ['quick', 'soup'] }), 'every tag');
  const butter = ingredientKey('butter', 'en');
  assert.ok(fits(recipe, { ingredients: [butter] }));
  assert.ok(!fits(plain, { ingredients: [butter] }), 'butter beans are not butter');
  assert.deepEqual(
    activeFilters({ ...noFilters, stars: 2, tags: ['quick', 'gone'], ingredients: [butter, 'gone'] }, ['quick'], all),
    { stars: 2, minutes: null, tags: ['quick'], ingredients: [butter] },
    'what no recipe has no longer filters',
  );
});

test('the sentence for the filters', () => {
  const words = {
    lookingFor: 'Looking for something', lookingForWith: 'Looking for something with %', within: 'ready in %', halfHour: '30 minutes or less', hour: 'an hour or less', atLeast: 'with %', exactly: 'just %',
    stars: (count) => `${count} stars`, tag: 'tagged %', tags: 'tags %', and: ' and ', more: (count) => `${count} more`,
  };
  const say = (filters, names = []) => filterSentence({ ...noFilters, ...filters }, names, words).map(({ text, chosen }) => (chosen ? `[${text}]` : text)).join('');
  assert.equal(say({ stars: 4, minutes: 60 }, ['garlic', 'lemon']), 'Looking for something with [garlic] and [lemon], ready in [an hour or less], with [4 stars].');
  assert.equal(say({ minutes: 30, tags: ['cake'] }), 'Looking for something ready in [30 minutes or less], tagged [cake].');
  assert.equal(say({ stars: 5 }), 'Looking for something just [5 stars].');
  assert.equal(say({ tags: ['a', 'b', 'c', 'd'] }), 'Looking for something tags [a], [b] and [2 more].');
});

test('searching cookbooks', () => {
  const cookbook = { name: 'Weihnachtsbäckerei', description: 'Plätzchen und das Menü für den 24.' };
  assert.ok(matchesCookbook(cookbook, searchWords('backerei')), 'part of the name, without umlauts');
  assert.ok(matchesCookbook(cookbook, searchWords('menu platzchen')), 'every word in the description');
  assert.ok(!matchesCookbook(cookbook, searchWords('menü suppe')), 'one word missing');
  assert.ok(matchesCookbook({ name: 'Soups' }, []), 'no search');
  assert.ok(matchesCookbook({ name: 'Soups', description: null }, searchWords('soup')), 'no description');
});

test('the order of the cookbooks in "Add to cookbook"', () => {
  const books = ['Bread', 'Christmas', 'Easter', 'Soups', 'Summer'].map((id) => ({ id }));
  const order = (opened, made) => cookbooksInOrder(books, opened, made).map(({ id }) => id);
  assert.deepEqual(order({ ticked: [], mixed: [] }), ['Bread', 'Christmas', 'Easter', 'Soups', 'Summer'], 'by name');
  assert.deepEqual(order({ ticked: ['Soups', 'Easter'], mixed: ['Christmas'] }), ['Easter', 'Soups', 'Christmas', 'Bread', 'Summer'], 'ticked, partly ticked, the rest');
  assert.deepEqual(order({ ticked: ['Easter'], mixed: [] }, 'Summer'), ['Summer', 'Easter', 'Bread', 'Christmas', 'Soups'], 'the one just made first');
});

test('tags', () => {
  assert.equal(cleanTag('  #Quick   Dinner '), 'quick dinner');
  assert.equal(cleanTag('#'), '');
  assert.deepEqual(addTags(['quick'], 'Vegetarian, quick, , brunch'), ['quick', 'vegetarian', 'brunch']);
  assert.deepEqual(allTags([{ tags: ['soup', 'quick'] }, { tags: ['quick'] }, { tags: ['baking'] }]), ['quick', 'baking', 'soup']);
  assert.deepEqual(tagSuggestions(['quick', 'brunch', 'bread', 'soup'], ['bread'], 'BR'), ['brunch']);
  assert.deepEqual(tagSuggestions(['quick', 'soup'], [], ''), ['quick', 'soup']);
});

test('the tags the form offers, in its language', () => {
  const german = { title: 'Linsensuppe', tags: ['vegetarisch', 'suppe'], ingredients: [], language: 'de', translations: {} };
  const card = { title: 'Lentil soup', tags: ['vegetarian', 'soup'], ingredients: {}, stamp: cardStamp(german) };
  const translated = { ...german, translations: { en: { card } } };
  const english = { title: 'Salad', tags: ['vegetarian', 'quick'], ingredients: [], language: 'en', translations: {} };
  const unknown = { title: 'Toast', tags: ['breakfast'], ingredients: [], language: null, translations: {} };
  assert.deepEqual(tagsIn([translated, english, unknown], 'en'), ['vegetarian', 'breakfast', 'quick', 'soup'], 'translated tags join the same ones');
  assert.deepEqual(tagsIn([german, english], 'en'), ['quick', 'vegetarian'], 'none while a recipe has no card yet');
  assert.deepEqual(tagsIn([translated, english], 'de'), ['suppe', 'vegetarisch'], 'an English recipe without a German card gives none');
  const outdated = { ...translated, tags: ['vegetarisch'] };
  assert.deepEqual(tagsIn([outdated], 'en'), [], 'a card of the recipe as it was counts no more');
});

test('changing a tag on every recipe', () => {
  const recipe = (id, tags, extra = {}) => ({ id, title: id, tags, ingredients: [], description: null, steps: [], language: 'en', translations: {}, updatedAt: `2026-12-0${id.length}T10:00:00.000Z`, ...extra });
  const recipes = [recipe('a', ['veggie', 'quick']), recipe('bb', ['vegetarian', 'veggie']), recipe('ccc', ['soup'])];
  assert.deepEqual(tagCounts(recipes, 'en'), [
    { tag: 'quick', count: 1 },
    { tag: 'soup', count: 1 },
    { tag: 'vegetarian', count: 1 },
    { tag: 'veggie', count: 2 },
  ]);

  const renamed = changeTag(recipes, 'en', 'veggie', ' Plant  Based ');
  assert.deepEqual(renamed.map((change) => [change.id, change.tags]), [['a', ['plant based', 'quick']], ['bb', ['vegetarian', 'plant based']]], 'in its place, cleaned');
  assert.equal(renamed[0].basedOn, recipes[0].updatedAt);

  const merged = changeTag(recipes, 'en', 'veggie', 'vegetarian');
  assert.deepEqual(merged.map((change) => change.tags), [['vegetarian', 'quick'], ['vegetarian']], 'a recipe with both keeps it once');

  assert.deepEqual(changeTag(recipes, 'en', 'veggie', null).map((change) => change.tags), [['quick'], ['vegetarian']], 'deleted');
  assert.deepEqual(changeTag(recipes, 'en', 'veggie', 'veggie'), [], 'unchanged');
  assert.deepEqual(changeTag(recipes, 'en', 'veggie', '  '), [], 'empty');
  assert.deepEqual(changeTag(recipes, 'en', 'pasta', 'noodles'), [], 'no recipe has it');

  // A German recipe shown in English: matched by its card, the stored tag changed in the same place, the card kept
  const german = recipe('dddd', ['vegetarisch', 'schnell'], { language: 'de' });
  german.translations = { en: { card: { stamp: cardStamp(german), title: 'dddd', tags: ['vegetarian', 'quick'], ingredients: {} } } };
  assert.deepEqual(shownIn(german, 'en').tags, ['vegetarian', 'quick']);
  const [change] = changeTag([german], 'en', 'vegetarian', 'plant based');
  assert.deepEqual(change.tags, ['plant based', 'schnell']);
  const after = { ...german, tags: change.tags, translations: change.translations };
  assert.deepEqual(shownIn(after, 'en').tags, ['plant based', 'quick'], 'the card is still in use');

  // Undo: back to before, but not for a recipe edited since
  const applied = merged.map((written) => ({ ...written, before: { tags: recipes.find((r) => r.id === written.id).tags, translations: {} } }));
  const now = [recipe('a', ['vegetarian', 'quick'], { updatedAt: 'later' }), recipe('bb', ['vegetarian', 'brunch'])];
  const reverted = revertTagChanges(now, applied);
  assert.deepEqual(reverted, [{ id: 'a', basedOn: 'later', tags: ['veggie', 'quick'], translations: {} }]);
});

const { boxInPhoto, maxPieces, photoPieces } = await import('../src/lib/photoPieces.ts');

test('cutting long screenshots into pieces', () => {
  assert.deepEqual(photoPieces(1080, 2400), [{ top: 0, bottom: 1 }], 'a phone screenshot stays whole');
  assert.deepEqual(photoPieces(4000, 3000), [{ top: 0, bottom: 1 }], 'a camera photo stays whole');
  const pieces = photoPieces(1080, 6500);
  assert.equal(pieces.length, maxPieces);
  assert.equal(pieces[0].top, 0);
  assert.equal(pieces.at(-1).bottom, 1);
  for (let index = 1; index < pieces.length; index++) assert.ok(pieces[index].top < pieces[index - 1].bottom, 'neighbours overlap');
  assert.equal(photoPieces(1000, 3000).length, 2);
  assert.equal(photoPieces(500, 20000).length, maxPieces, 'never more than the limit');
  const box = boxInPhoto({ top: 0.5, bottom: 1 }, { top: 0.2, left: 0.1, bottom: 0.6, right: 0.9 });
  assert.deepEqual(box, { top: 0.6, left: 0.1, bottom: 0.8, right: 0.9 });
});

test('step ingredients: compound words, and an ingredient listed twice', async () => {
  const { clearlyMentioned, mentions } = await import('../src/lib/stepIngredients.ts');
  const item = (id, name) => ({ id, amount: null, unit: '', name });
  const linked = (text, list, before) => [...clearlyMentioned(text, list, before)].sort();

  // The end or the start of a German compound
  assert.deepEqual(linked('Das Öl erhitzen.', [item('a', 'Olivenöl'), item('b', 'Zwiebel')]), ['a']);
  assert.deepEqual(linked('Mehl und Salz mischen.', [item('a', 'Weizenmehl'), item('b', 'Meersalz')]), ['a', 'b']);
  assert.deepEqual(linked('Den Knoblauch hacken.', [item('a', 'Knoblauchzehen')]), ['a']);
  assert.equal(mentions('Das Öl erhitzen.', item('a', 'Rapsöl')), true);
  // A word that fits fully wins over a compound; two compounds that fit link neither
  assert.deepEqual(linked('Add the milk.', [item('a', 'milk'), item('b', 'buttermilk')]), ['a']);
  assert.deepEqual(linked('Das Öl erhitzen.', [item('a', 'Olivenöl'), item('b', 'Sesamöl')]), []);
  // English words that merely end alike are no compounds
  assert.deepEqual(linked('Add ice.', [item('a', 'rice')]), []);
  assert.deepEqual(linked('Add the ale.', [item('a', 'kale')]), []);
  assert.deepEqual(linked('Eine Prise Salz.', [item('a', 'Eis')]), []);

  // Listed twice: the first one no earlier step uses, once per step
  const sugar = [item('a', 'Zucker'), item('b', 'Mehl'), item('c', 'Zucker')];
  assert.deepEqual(linked('Zucker und Mehl verrühren, dann noch mehr Zucker.', sugar), ['a', 'b']);
  assert.deepEqual(linked('Zucker aufkochen.', sugar, new Set(['a'])), ['c']);
  assert.deepEqual(linked('Zucker darüberstreuen.', sugar, new Set(['a', 'c'])), []);
});

test('step ingredients: a word that only describes an ingredient does not mention it', async () => {
  const { clearlyMentioned, mentions } = await import('../src/lib/stepIngredients.ts');
  const item = (id, name) => ({ id, amount: null, unit: '', name });
  const linked = (text, list) => [...clearlyMentioned(text, list)].sort();

  // "a large pot" is no large lemon, and "al dente" is no part of "optional"
  const linguine = [
    item('linguine', 'linguine'),
    item('lemon', 'large lemon'),
    item('salt', 'salt'),
    item('garnish', 'grated Parmesan, lemon zest, crushed red pepper, parsley or a combination, for garnish (optional)'),
  ];
  const boil = 'Bring a large pot of salted water to a boil. Add the linguine and cook until al dente. Reserve 2 cups pasta water, then drain the noodles.';
  assert.deepEqual(linguine.filter((one) => mentions(boil, one)).map((one) => one.id), ['linguine', 'salt']);
  assert.deepEqual(linked(boil, linguine), ['linguine', 'salt']);
  // What it is still counts
  assert.equal(mentions('Squeeze the lemon.', linguine[1]), true);
  assert.equal(mentions('Top with Parmesan.', linguine[3]), true);
  // Nor do the small words of a name
  assert.equal(mentions('Cook for 5 minutes or until soft.', item('a', 'parsley or basil, for garnish')), false);

  // German, whatever the ending
  assert.deepEqual(linked('Einen großen Topf mit Wasser aufsetzen.', [item('a', 'große Zwiebel')]), []);
  assert.deepEqual(linked('Bei mittlerer Hitze braten.', [item('a', 'mittlere Karotte')]), []);
  assert.deepEqual(linked('In einen Topf geben, ein Blatt dazu.', [item('a', 'Rotwein')]), []);
  assert.deepEqual(linked('Den Wein angießen.', [item('a', 'trockener Rotwein')]), ['a']);
  // The two-letter words that do end a compound
  assert.deepEqual(linked('Das Ei trennen.', [item('a', 'Hühnerei')]), ['a']);

  // Describing words still tell two ingredients apart, and name one that has no other word
  const tomatoes = [item('a', 'fresh tomatoes'), item('b', 'dried tomatoes')];
  assert.deepEqual(linked('Add the dried tomatoes.', tomatoes), ['b']);
  assert.deepEqual(linked('Das Gehackte anbraten.', [item('a', 'Gehacktes'), item('b', 'Zwiebel')]), ['a']);
});

test("the model's answer: casing and which ingredients each step uses", () => {
  const answer = (extra) =>
    JSON.stringify({ found: true, title: 'SPAGHETTI CARBONARA', ingredients: ['200 g spaghetti', '', '2 eggs'], steps: ['Cook.', 'Mix.'], ...extra });
  const draft = draftFromModelAnswer(answer({ stepIngredients: [[1], [3, 1, 3, 9]] }), null);
  assert.equal(draft.title, 'Spaghetti carbonara');
  // The empty line is left out, so the eggs are the second ingredient; a number that isn't there is dropped
  assert.deepEqual(draft.stepIngredients, [[0], [1, 0]]);
  // An answer that doesn't fit the steps is ignored, and the app links what the text mentions
  assert.equal(draftFromModelAnswer(answer({ stepIngredients: [[1]] }), null).stepIngredients, undefined);
  assert.equal(draftFromModelAnswer(answer({}), null).stepIngredients, undefined);
});

test('titles in capitals only', async () => {
  const { unshout } = await import('../src/lib/recipeImport/jsonLd.ts');
  assert.equal(unshout('APFELKUCHEN VOM BLECH'), 'Apfelkuchen vom blech');
  assert.equal(unshout('„ÖFEN-GERICHT“'), '„Öfen-gericht“');
  assert.equal(unshout('BBQ chicken'), 'BBQ chicken');
  assert.equal(unshout('BLT'), 'BLT');
});

test('the shared ingredient list: an ingredient listed twice is one line', async () => {
  const { combined } = await import('../src/lib/combinedIngredients.ts');
  const line = (amount, unit, name) => ({ amount, unit, name });
  assert.deepEqual(combined([line(100, 'g', 'Zucker'), line(1, 'tbsp', 'Öl'), line(50, 'g', 'zucker '), line(null, '', 'Salz'), line(null, '', 'Salz'), line(2, 'tbsp', 'Öl'), line(null, 'g', 'Zucker')]), [
    line(150, 'g', 'Zucker'),
    line(3, 'tbsp', 'Öl'),
    line(null, '', 'Salz'),
    line(null, 'g', 'Zucker'),
  ]);
});

test('scaling the amounts in the form', async () => {
  const { scaleAmounts, unscaleAmounts } = await import('../src/lib/formScaling.ts');
  const ingredients = [
    { id: 'a', amount: 1000, unit: 'g', name: 'Kartoffeln' },
    { id: 'b', amount: 8, unit: '', name: 'Eier' },
    { id: 'c', amount: 3, unit: 'tbsp', name: 'Öl' },
    { id: 'd', amount: null, unit: '', name: 'Salz' },
  ];
  const steps = [{ key: 's1', text: 'Fry.', ingredients: [{ ingredientId: 'c', amount: 1 }, { ingredientId: 'b' }] }];

  const down = scaleAmounts(ingredients, steps, 8, 2, null);
  assert.deepEqual(down.ingredients.map((item) => item.amount), [250, 2, 0.75, null]);
  assert.deepEqual(down.steps[0].ingredients, [{ ingredientId: 'c', amount: 0.25 }, { ingredientId: 'b' }]);

  // Up again from as written, not from the rounded amounts: 8 → 3 → 8 gives back what was there
  const odd = scaleAmounts(ingredients, steps, 8, 3, null);
  const back = scaleAmounts(odd.ingredients, odd.steps, 3, 8, odd.scaling);
  assert.deepEqual(back.ingredients.map((item) => item.amount), [1000, 8, 3, null]);
  assert.deepEqual(back.steps[0].ingredients[0].amount, 1);

  // Undo, except what was changed by hand since
  const edited = down.ingredients.map((item) => (item.id === 'b' ? { ...item, amount: 3 } : item));
  const undone = unscaleAmounts(edited, down.steps, down.scaling);
  assert.deepEqual(undone.ingredients.map((item) => item.amount), [1000, 3, 3, null]);
  assert.deepEqual(undone.steps[0].ingredients[0].amount, 1);

  // Scaling on after a change by hand: the changed one counts as written for the servings it was changed at
  const again = scaleAmounts(edited, down.steps, 2, 4, down.scaling);
  assert.deepEqual(again.ingredients.map((item) => item.amount), [500, 6, 1.5, null]);
  assert.equal(again.scaling.from, 8);
});

test('ingredient groups', async () => {
  const { groupTitleOf, startsGroup, renameGroup } = await import('../src/lib/ingredientGroups.ts');
  assert.equal(groupTitleOf('Für die Glasur:'), 'Für die Glasur');
  assert.equal(groupTitleOf('  For the dressing :  '), 'For the dressing');
  assert.equal(groupTitleOf('2 tbsp:'), null);
  assert.equal(groupTitleOf('olive oil'), null);
  assert.equal(groupTitleOf(':'), null);

  const list = [
    { id: 'a', amount: 1, unit: '', name: 'Ei' },
    { id: 'b', amount: 200, unit: 'g', name: 'Mehl', group: 'Teig' },
    { id: 'c', amount: 50, unit: 'g', name: 'Zucker', group: 'Teig' },
    { id: 'd', amount: 100, unit: 'g', name: 'Zucker', group: 'Glasur' },
  ];
  assert.deepEqual(list.map((_, index) => startsGroup(list, index)), [false, true, false, true]);
  assert.deepEqual(renameGroup(list, 'b', 'Mürbteig').map((item) => item.group), [undefined, 'Mürbteig', 'Mürbteig', 'Glasur']);
  // Removing a group: its ingredients join the one before
  assert.deepEqual(renameGroup(list, 'd', null).map((item) => item.group), [undefined, 'Teig', 'Teig', 'Teig']);
  assert.equal('group' in renameGroup(list, 'b', null)[1], false);
});

test('a group keeps its title key while its first ingredient changes', async () => {
  const { groupTitleKeys } = await import('../src/lib/ingredientGroups.ts');
  const list = [{ id: 'a' }, { id: 'e', group: 'G' }, { id: 'f', group: 'G' }, { id: 'x', group: 'H' }];
  const first = groupTitleKeys(list, new Map());
  assert.deepEqual([...first.keys], [['e', 'title-e'], ['x', 'title-x']]);
  // e dragged out of the top of G: G now starts at f and keeps its key
  const out = groupTitleKeys([{ id: 'a' }, { id: 'e' }, { id: 'f', group: 'G' }, { id: 'x', group: 'H' }], first.byIngredient);
  assert.deepEqual([...out.keys], [['f', 'title-e'], ['x', 'title-x']]);
  // a dragged in at G's top: still the same key
  const into = groupTitleKeys([{ id: 'e' }, { id: 'a', group: 'G' }, { id: 'f', group: 'G' }, { id: 'x', group: 'H' }], out.byIngredient);
  assert.deepEqual([...into.keys], [['a', 'title-e'], ['x', 'title-x']]);
  // A group split in two: the second half gets a key of its own
  const split = groupTitleKeys([{ id: 'e', group: 'G' }, { id: 'a' }, { id: 'f', group: 'G' }], first.byIngredient);
  assert.deepEqual([...split.keys], [['e', 'title-e'], ['f', 'title-f']]);
});

test('an ingredient listed twice in one group is one line, each step keeping its part', async () => {
  const { mergeDuplicates } = await import('../src/lib/ingredientGroups.ts');
  const ingredients = [
    { id: 'oil1', amount: 2, unit: 'tbsp', name: 'Olivenöl' },
    { id: 'onion', amount: 1, unit: '', name: 'Zwiebel' },
    { id: 'salt1', amount: null, unit: '', name: 'Salz' },
    { id: 'oil2', amount: 1, unit: 'tbsp', name: 'olivenöl' },
    { id: 'salt2', amount: null, unit: '', name: 'Salz' },
    { id: 'sugar1', amount: 50, unit: 'g', name: 'Zucker', group: 'Teig' },
    { id: 'sugar2', amount: 100, unit: 'g', name: 'Zucker', group: 'Glasur' },
  ];
  const steps = [
    { text: 'Zwiebel in Öl anbraten.', ingredients: [{ ingredientId: 'oil1' }, { ingredientId: 'onion' }] },
    { text: 'Mit Öl und Salz abschmecken.', ingredients: [{ ingredientId: 'oil2' }, { ingredientId: 'salt2' }] },
    { text: 'Alles Öl.', ingredients: [{ ingredientId: 'oil1' }, { ingredientId: 'oil2' }] },
    { text: 'Glasur.', ingredients: [{ ingredientId: 'sugar2' }] },
  ];
  const result = mergeDuplicates(ingredients, steps);
  assert.deepEqual(result.ingredients.map((item) => [item.id, item.amount]), [['oil1', 3], ['onion', 1], ['salt1', null], ['sugar1', 50], ['sugar2', 100]]);
  assert.deepEqual(result.steps[0].ingredients, [{ ingredientId: 'oil1', amount: 2 }, { ingredientId: 'onion' }]);
  assert.deepEqual(result.steps[1].ingredients, [{ ingredientId: 'oil1', amount: 1 }, { ingredientId: 'salt1' }]);
  // Both parts together are all of it
  assert.deepEqual(result.steps[2].ingredients, [{ ingredientId: 'oil1' }]);
  assert.deepEqual(result.steps[3].ingredients, [{ ingredientId: 'sugar2' }]);
  // Nothing twice: the same lists back
  const single = [ingredients[1]];
  assert.equal(mergeDuplicates(single, []).ingredients, single);
});

test('imported ingredients in the order the steps use them', async () => {
  const { inOrderOfUse } = await import('../src/lib/ingredientGroups.ts');
  const list = (...items) => items.map(([id, group]) => ({ id, amount: null, unit: '', name: id, ...(group ? { group } : {}) }));
  const steps = (...uses) => uses.map((ids) => ({ text: 'x', ingredients: ids.map((ingredientId) => ({ ingredientId })) }));
  const order = (ingredients, uses) => inOrderOfUse(ingredients, steps(...uses)).map((item) => item.id);

  // By first use; the same step keeps the source's order, whatever order the step names them in
  assert.deepEqual(order(list(['pasta'], ['salt'], ['oil'], ['onion']), [['onion', 'oil'], ['pasta', 'salt'], ['oil']]), ['oil', 'onion', 'pasta', 'salt']);
  // One no step uses goes with the one before it, or at the start with the one after it
  assert.deepEqual(order(list(['a'], ['unused'], ['b']), [['b'], ['a']]), ['b', 'a', 'unused']);
  assert.deepEqual(order(list(['unused'], ['a'], ['b']), [['b'], ['a']]), ['b', 'unused', 'a']);
  // Groups stay where they are, each sorted on its own
  assert.deepEqual(
    order(list(['icing', 'Glaze'], ['lemon', 'Glaze'], ['sugar', 'Dough'], ['flour', 'Dough']), [['flour'], ['sugar'], ['lemon'], ['icing']]),
    ['lemon', 'icing', 'flour', 'sugar'],
  );
  // No links: the same list back
  const plain = list(['a'], ['b']);
  assert.equal(inOrderOfUse(plain, [{ text: 'x' }]), plain);
});

test("the model's answer: ingredient groups", () => {
  const draft = draftFromModelAnswer(
    JSON.stringify({ found: true, title: 'Kuchen', ingredients: ['200 g Mehl', '', '100 g Zucker'], ingredientGroups: ['Für den Teig:', null, 'Glasur'], steps: ['Backen.'] }),
    null,
  );
  assert.deepEqual(draft.ingredientGroups, ['Für den Teig', 'Glasur']);
  const none = draftFromModelAnswer(JSON.stringify({ found: true, title: 'K', ingredients: ['1 Ei'], ingredientGroups: [null], steps: ['x'] }), null);
  assert.equal(none.ingredientGroups, undefined);
});

const { readRecipeFile, minutesOf, servingsOf } = await import('../src/lib/recipeFiles/read.ts');
const { exportArchive, exportFileName } = await import('../src/lib/recipeFiles/write.ts');
const { gzipSync, strToU8, zipSync } = await import('fflate');

// A tiny JPEG-ish payload, long enough to count as a photo
const photoBytes = Uint8Array.from({ length: 120 }, (_, index) => index);
const photoBase64 = btoa(String.fromCharCode(...photoBytes));

test('recipe files: times and servings as apps write them', () => {
  assert.equal(minutesOf('15 min'), 15);
  assert.equal(minutesOf('1 hr 30 mins'), 90);
  assert.equal(minutesOf('1h30'), 90);
  assert.equal(minutesOf('1 Std. 20 Min.'), 80);
  assert.equal(minutesOf('1.5 hours'), 90);
  assert.equal(minutesOf('PT20M'), 20);
  assert.equal(minutesOf('45'), 45);
  assert.equal(minutesOf(''), null);
  assert.equal(minutesOf('about'), null);
  assert.equal(servingsOf('für 4 Personen'), 4);
  assert.equal(servingsOf(6), 6);
});

test('recipe files: this app\'s export reads back exactly', () => {
  const recipe = {
    id: 'r1',
    title: 'Lemon pasta',
    description: 'Bright',
    servings: 2,
    prepTime: 10,
    cookTime: 15,
    ingredients: [
      { id: 'a', amount: 200, unit: 'g', name: 'spaghetti' },
      { id: 'b', amount: 1, unit: '', name: 'lemon', group: 'Sauce' },
    ],
    steps: [{ text: 'Boil the pasta.', ingredients: [{ ingredientId: 'a' }] }, { text: 'Add lemon.' }],
    imagePath: 'abc.jpg',
    sourceNote: 'Grandma',
    sourceUrl: null,
    tags: ['quick'],
    notes: 'Less salt',
    rating: 4,
    language: 'en',
    // Not read back: made again when needed
    translations: { de: { card: { stamp: 'x', title: 'Zitronennudeln', tags: [], ingredients: {} } } },
    nutrition: { ingredients: {} },
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-02T00:00:00.000Z',
  };
  const other = { ...recipe, id: 'r2', title: 'No photo', imagePath: null };
  const bytes = exportArchive([recipe, other], new Map([['abc.jpg', photoBytes]]), '2026-12-04T10:00:00.000Z');
  const found = readRecipeFile(bytes);
  assert.equal(found.length, 2);
  const { id: _id, createdAt: _c, updatedAt: _u, ...input } = recipe;
  assert.deepEqual(found[0].exact, { ...input, imagePath: null, translations: {}, nutrition: null });
  assert.deepEqual([...found[0].photo], [...photoBytes]);
  assert.equal(found[1].photo, null);
  // Zipped once more to send it
  assert.equal(readRecipeFile(zipSync({ 'export.zip': bytes })).length, 2);
  assert.equal(exportFileName(new Date(2026, 11, 4)), 'RecipeBuddy 2026-12-04.zip');
});

test('recipe files: a zip of gzipped JSON per recipe (Paprika)', () => {
  const one = {
    name: 'SPAGHETTI CARBONARA',
    ingredients: '200 g spaghetti\n\nFor the sauce:\n2 eggs\n50 g pecorino',
    directions: '1. Boil the pasta.\n2. Mix eggs and cheese.',
    servings: '4 servings',
    prep_time: '10 mins',
    cook_time: '1 hr',
    source: 'Some book',
    source_url: 'https://example.com/carbonara',
    notes: 'Use guanciale.',
    nutritional_info: '600 kcal',
    categories: ['Pasta', 'Dinner'],
    rating: 5,
    photo_data: photoBase64,
  };
  const two = { name: 'Toast', ingredients: 'bread', directions: 'Toast it.', rating: 0, categories: [] };
  const file = zipSync({
    'Spaghetti.paprikarecipe': gzipSync(strToU8(JSON.stringify(one))),
    'Toast.paprikarecipe': gzipSync(strToU8(JSON.stringify(two))),
  });
  const found = readRecipeFile(file);
  assert.equal(found.length, 2);
  const draft = found[0].draft;
  assert.equal(draft.title, 'Spaghetti carbonara');
  assert.deepEqual(draft.ingredients, ['200 g spaghetti', '2 eggs', '50 g pecorino']);
  assert.deepEqual(draft.ingredientGroups, [null, 'For the sauce', 'For the sauce']);
  assert.deepEqual(draft.steps, ['Boil the pasta.', 'Mix eggs and cheese.']);
  assert.equal(draft.servings, 4);
  assert.equal(draft.prepTime, 10);
  assert.equal(draft.cookTime, 60);
  assert.equal(draft.sourceUrl, 'https://example.com/carbonara');
  assert.equal(draft.sourceNote, 'Some book');
  assert.deepEqual(draft.tags, ['Pasta', 'Dinner']);
  assert.equal(draft.notes, 'Use guanciale.');
  assert.equal(draft.nutrition, '600 kcal');
  assert.equal(draft.rating, 5);
  assert.deepEqual([...found[0].photo], [...photoBytes]);
  assert.equal(found[1].draft.rating, null);
  assert.equal(found[1].draft.ingredientGroups, undefined);
});

test('recipe files: Mela, with "#" group titles', () => {
  const mela = {
    id: 'x',
    title: 'Pancakes',
    text: 'Fluffy.',
    yield: '4',
    prepTime: '5 min',
    cookTime: '20 min',
    ingredients: '# Batter\n200 g flour\n2 eggs\n# Topping\nmaple syrup',
    instructions: '# Batter\nWhisk everything.\nFry.',
    link: 'https://example.com/pancakes',
    categories: ['Breakfast'],
    images: [photoBase64],
    notes: 'Rest the batter.',
  };
  const [found] = readRecipeFile(strToU8(JSON.stringify(mela)));
  assert.deepEqual(found.draft.ingredientGroups, ['Batter', 'Batter', 'Topping']);
  assert.deepEqual(found.draft.steps, ['Whisk everything.', 'Fry.']);
  assert.equal(found.draft.description, 'Fluffy.');
  assert.equal(found.draft.sourceUrl, 'https://example.com/pancakes');
  assert.ok(found.photo);
});

test('recipe files: Crouton, with structured ingredients', () => {
  const crumb = {
    name: 'Soup',
    serves: 2,
    duration: 10,
    cookingDuration: 30,
    webLink: 'https://example.com/soup',
    tags: [{ name: 'Winter' }],
    ingredients: [
      { order: 1, ingredient: { name: 'stock' }, quantity: { amount: 500, quantityType: 'MILLS' } },
      { order: 0, ingredient: { name: 'onion' }, quantity: { amount: 1, quantityType: 'ITEM' }, notes: 'diced' },
      { order: 2, ingredient: { name: 'salt' } },
    ],
    steps: [
      { order: 1, step: 'Simmer.' },
      { order: 0, step: 'Start', isSection: true },
    ],
    images: [photoBase64],
  };
  const found = readRecipeFile(zipSync({ 'Soup.crumb': strToU8(JSON.stringify(crumb)) }));
  assert.equal(found.length, 1);
  assert.deepEqual(found[0].draft.ingredients, ['1 onion, diced', '500 ml stock', 'salt']);
  assert.deepEqual(found[0].draft.steps, ['Simmer.']);
  assert.equal(found[0].draft.cookTime, 30);
  assert.deepEqual(found[0].draft.tags, ['Winter']);
});

test('recipe files: a saved page with recipe data, and files without recipes', () => {
  const html = page({ '@context': 'https://schema.org', '@type': 'Recipe', name: 'Salad', recipeIngredient: ['1 lettuce'], recipeInstructions: 'Wash it.' });
  const [found] = readRecipeFile(strToU8(html));
  assert.equal(found.draft.title, 'Salad');
  assert.deepEqual(readRecipeFile(strToU8('%PDF-1.4 something')), []);
  assert.deepEqual(readRecipeFile(strToU8('{"hello": "world"}')), []);
  assert.deepEqual(readRecipeFile(zipSync({ 'a.txt': strToU8('hi') })), []);
  assert.deepEqual(readRecipeFile(new Uint8Array([0x50, 0x4b, 1, 2])), []);
});

test('the screen atlas has every screen', async () => {
  const { readdir } = await import('node:fs/promises');
  const { atlasGroups, atlasOwnRoutes } = await import('../src/lib/atlas/screens.ts');
  const appDir = new URL('../src/app/', import.meta.url);
  const files = await readdir(appDir, { recursive: true });
  const routes = files
    .map((file) => file.replaceAll('\\', '/'))
    .filter((file) => /\.tsx$/.test(file) && !file.includes('+api') && file !== '+html.tsx' && !file.split('/').pop().startsWith('_'))
    .map((file) => file.replace(/(\.web)?\.tsx$/, '').replace(/\([^/]*\)\//g, ''));
  const known = new Set([...atlasGroups.flatMap((group) => group.screens.map((screen) => screen.route)), ...atlasOwnRoutes]);
  const missing = routes.filter((route) => !known.has(route));
  assert.deepEqual(missing, [], `Add these routes to src/lib/atlas/screens.ts: ${missing.join(', ')}`);
});

test('the test login key', async () => {
  const { keyAccepted } = await import('../src/lib/testLogin/server.ts');
  // Without a key set, nobody gets in
  assert.equal(keyAccepted(null, {}), false);
  assert.equal(keyAccepted('anything', {}), false);
  assert.equal(keyAccepted('', { TEST_LOGIN_KEY: '' }), false);
  const env = { TEST_LOGIN_KEY: 'correct-horse' };
  assert.equal(keyAccepted('correct-horse', env), true);
  assert.equal(keyAccepted(null, env), false);
  assert.equal(keyAccepted('', env), false);
  assert.equal(keyAccepted('correct-horsx', env), false);
  assert.equal(keyAccepted('correct-horse-and-more', env), false);
});

const { cookbookPlace, placeOf } = await import('../src/lib/tabs.ts');

test('where the app is', () => {
  const stack = (key, ...names) => ({ key, index: names.length - 1, routes: names.map((name) => ({ name, key: name })) });
  const tabsAt = (index, states = {}) => ({
    key: 'tabs',
    index,
    routes: ['(home)', '(shelf)', '(shopping)', '(settings)'].map((name) => ({ name, key: name, state: states[name] })),
  });
  const root = (...routes) => ({ routes: [{ name: '__root', state: { index: routes.length - 1, routes } }] });
  const page = (place) => [place.tab, place.page?.name, place.depth];

  // Deeper in a tab
  const cooking = root({ name: '(tabs)', state: tabsAt(1, { '(shelf)': stack('c', 'cookbooks', 'cookbook/[id]', 'recipe/[id]') }) });
  assert.deepEqual(page(placeOf(cooking)), ['cookbooks', 'recipe/[id]', 3]);
  assert.equal(placeOf(cooking).stackKey, 'c');
  assert.equal(placeOf(cooking).tabsKey, 'tabs');
  // A tab not rendered yet is on its own page
  assert.deepEqual(page(placeOf(root({ name: '(tabs)', state: tabsAt(2) }))), ['groceries', 'groceries', 1]);
  // Before the tabs have a state, the app starts on Recipes
  assert.deepEqual(page(placeOf(root({ name: '(tabs)' }))), ['recipes', 'index', 1]);
  // A page over the tabs is in no tab
  assert.deepEqual(page(placeOf(root({ name: '(tabs)', state: tabsAt(0) }, { name: 'add' }))), [null, 'add', 0]);
  assert.deepEqual(page(placeOf(undefined)), [null, undefined, 0]);

  // Where a cookbook named on a recipe opens: over the list of cookbooks, with nothing else left above that
  const shelf = (...pages) => root({ name: '(tabs)', state: tabsAt(0, { '(shelf)': { key: 'c', index: pages.length - 1, routes: pages } }) });
  const list = { name: 'cookbooks' };
  const book = (id) => ({ name: 'cookbook/[id]', params: { id } });
  const recipe = { name: 'recipe/[id]', params: { id: 'r' } };
  assert.deepEqual(cookbookPlace(shelf(list), 'a'), { stackKey: 'c', above: 0, open: false });
  assert.deepEqual(cookbookPlace(shelf(list, book('a'), recipe), 'a'), { stackKey: 'c', above: 1, open: true });
  assert.deepEqual(cookbookPlace(shelf(list, book('a')), 'a'), { stackKey: 'c', above: 0, open: true });
  assert.deepEqual(cookbookPlace(shelf(list, book('a'), recipe), 'b'), { stackKey: 'c', above: 2, open: false });
  assert.deepEqual(cookbookPlace(root({ name: '(tabs)', state: tabsAt(0) }), 'a'), { stackKey: undefined, above: 0, open: false });
});

const { groceryRows, newestLast, recipeGroceries, onList, rememberBought, boughtBeforeFor, grocerySuggestions, positionBetween, addedTimes, rowPosition } = await import('../src/lib/groceries.ts');

const grocery = (name, amount, unit, extra = {}) => ({
  id: `${name}-${amount}-${extra.createdAt ?? ''}`,
  name,
  amount,
  unit,
  recipeId: null,
  recipeTitle: null,
  addedBy: null,
  tickedAt: null,
  collectionId: null,
  createdAt: '2026-12-01T10:00:00.000Z',
  updatedAt: '2026-12-01T10:00:00.000Z',
  ...extra,
});

test('grocery rows add up the same thing', () => {
  const { open, ticked } = groceryRows([
    grocery('Flour', 500, 'g', { recipeId: 'bread', recipeTitle: 'Bread' }),
    grocery('milk', null, ''),
    grocery('flour ', 200, 'g', { recipeId: 'pancakes', recipeTitle: 'Pancakes', createdAt: '2026-12-01T11:00:00.000Z' }),
    grocery('Flour', 1, 'kg'),
    grocery('Eggs', 2, '', { tickedAt: '2026-12-02T10:00:00.000Z' }),
    grocery('eggs', 4, '', { createdAt: '2026-12-01T12:00:00.000Z' }),
    grocery('Milk', null, '', { addedBy: 'lena', createdAt: '2026-12-01T13:00:00.000Z' }),
  ], 'me');
  // The last added on top. Written by hand, each milk is a line of its own (as on paper); a recipe's flour adds up
  assert.deepEqual(open.map((row) => [row.name, row.amount, row.unit, row.items.length]), [
    ['Milk', null, '', 1],
    ['eggs', 4, '', 1],
    ['Flour', 700, 'g', 2],
    ['milk', null, '', 1],
    ['Flour', 1, 'kg', 1],
  ]);
  assert.deepEqual(open[2].recipes, ['Bread', 'Pancakes']);
  assert.deepEqual(open[0].addedBy, ['lena']);
  // Ticked off ones are a row of their own
  assert.deepEqual(ticked.map((row) => [row.name, row.amount]), [['Eggs', 2]]);
});

test('grocery rows written by hand never add up, a recipe\'s do', () => {
  const { open } = groceryRows([
    grocery('Flour', 500, 'g', { id: 'a', createdAt: '2026-12-01T10:00:00.000Z' }),
    grocery('flour', 200, 'g', { id: 'b', createdAt: '2026-12-01T11:00:00.000Z' }),
    grocery('Flour', 300, 'g', { id: 'c', recipeId: 'bread', recipeTitle: 'Bread', createdAt: '2026-12-01T12:00:00.000Z' }),
    grocery('Flour', 100, 'g', { id: 'd', recipeId: 'cake', recipeTitle: 'Cake', createdAt: '2026-12-01T13:00:00.000Z' }),
  ], null, { order: 'newestLast' });
  assert.deepEqual(open.map((row) => [row.name, row.amount]), [['Flour', 500], ['flour', 200], ['Flour', 400]]);
});

test('a position between two others', () => {
  const sorted = (list) => [...list].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  const a = '2026-12-01T10:00:00.000Z';
  const b = '2026-12-01T10:00:00.001Z';
  // Neighbours, a prefix, far apart, and many written into one gap, always above and below the same way
  for (const [above, below] of [[a, b], [a, a + 'P'], [a, '2026-12-09T10:00:00.000Z'], ['2026-12-01T10W', '2026-12-01T10X']]) {
    let low = above;
    for (let i = 0; i < 60; i++) {
      const between = positionBetween(low, below);
      assert.ok(low < between && between < below, `${low} < ${between} < ${below}`);
      low = between;
    }
    let high = below;
    for (let i = 0; i < 60; i++) {
      const between = positionBetween(above, high);
      assert.ok(above < between && between < high, `${above} < ${between} < ${high}`);
      high = between;
    }
  }
  // Written anywhere, many times: each lands exactly where it was written, and the list stays in order
  let seed = 7;
  const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const list = [a, '2026-12-01T11:00:00.000Z', '2026-12-02T09:30:00.000Z'];
  for (let i = 0; i < 400; i++) {
    const at = Math.floor(random() * list.length);
    const made = positionBetween(list[at], list[at + 1] ?? null);
    list.splice(at + 1, 0, made);
    assert.deepEqual(sorted(list), list);
    assert.ok(!made.endsWith('!'));
  }
  assert.ok(Math.max(...list.map((p) => p.length)) < 120);
  // A row's position is its last item's; an item without one is where it was added
  assert.equal(rowPosition({ items: [grocery('x', null, '', { position: 'b' }), grocery('y', null, '', { position: 'c' })] }), 'c');
  assert.equal(rowPosition({ items: [grocery('x', null, '', { createdAt: a })] }), a);
  // Added between two rows: one after another, all between; at the end, where they were added
  const placed = addedTimes(3, Date.parse(a), { after: a, before: b });
  assert.deepEqual(sorted([a, b, ...placed.map((t) => t.position)]), [a, ...placed.map((t) => t.position), b]);
  assert.deepEqual(addedTimes(2, Date.parse(a)).map((t) => t.position), [a, b]);
  assert.deepEqual(addedTimes(1, Date.parse(b), { after: a, before: null }).map((t) => t.position), [b]);
});

test('grocery rows in their place, also one written between two', () => {
  const { open } = groceryRows([
    grocery('Salt', null, '', { id: 's', createdAt: '2026-12-01T10:00:00.000Z' }),
    grocery('Cocoa', null, '', { id: 'c', createdAt: '2026-12-01T11:00:00.000Z' }),
    grocery('Eggs', null, '', { id: 'e', createdAt: '2026-12-02T10:00:00.000Z', position: positionBetween('2026-12-01T10:00:00.000Z', '2026-12-01T11:00:00.000Z') }),
  ], null, { order: 'newestLast' });
  assert.deepEqual(open.map((row) => row.name), ['Salt', 'Eggs', 'Cocoa']);
});

test('grocery rows added together keep their order', () => {
  const at = (ms) => new Date(Date.parse('2026-12-01T10:00:00.000Z') + ms).toISOString();
  const { open } = groceryRows([
    grocery('sugar', 100, 'g', { createdAt: at(0) }),
    grocery('eggs', 2, '', { createdAt: at(1) }),
    grocery('butter', 50, 'g', { createdAt: at(2) }),
    grocery('milk', null, '', { createdAt: at(60_000) }),
  ]);
  assert.deepEqual(open.map((row) => row.name), ['milk', 'sugar', 'eggs', 'butter']);
});

test('grocery rows the other way round, for a phone: the last added at the end, additions in order', () => {
  const at = (ms) => new Date(Date.parse('2026-12-01T10:00:00.000Z') + ms).toISOString();
  const { open } = groceryRows([
    grocery('sugar', 100, 'g', { createdAt: at(0) }),
    grocery('eggs', 2, '', { createdAt: at(1) }),
    grocery('butter', 50, 'g', { createdAt: at(2) }),
    grocery('milk', null, '', { createdAt: at(60_000) }),
  ]);
  assert.deepEqual(newestLast(open).map((row) => row.name), ['sugar', 'eggs', 'butter', 'milk']);
});

test('ticked rows, last ticked first', () => {
  const { ticked } = groceryRows([
    grocery('a', null, '', { tickedAt: '2026-12-02T10:00:00.000Z' }),
    grocery('b', null, '', { tickedAt: '2026-12-02T11:00:00.000Z' }),
  ]);
  assert.deepEqual(ticked.map((row) => row.name), ['b', 'a']);
});

test('a recipe as groceries', () => {
  const lines = recipeGroceries(
    {
      id: 'r1',
      title: 'Cake ',
      ingredients: [
        { amount: 100, unit: 'g', name: 'Sugar' },
        { amount: 2, unit: '', name: 'Eggs' },
        { amount: 50, unit: 'g', name: 'sugar' },
        { amount: null, unit: '', name: ' ' },
        { amount: null, unit: '', name: 'Flat-leaf parsley, finely chopped, for garnish' },
        { amount: null, unit: '', name: 'flat-leaf parsley (to serve)' },
      ],
    },
    2,
  );
  assert.deepEqual(lines.map((line) => [line.name, line.amount, line.unit, line.recipeTitle]), [
    ['Sugar', 300, 'g', 'Cake'],
    ['Eggs', 4, '', 'Cake'],
    ['Flat-leaf parsley', null, '', 'Cake'],
  ]);
  assert.equal(onList('sugar', [grocery('Sugar', 1, 'kg')]), true);
  assert.equal(onList('sugar', [grocery('Sugar', 1, 'kg', { tickedAt: '2026-12-02T10:00:00.000Z' })]), false);
});

test("a recipe's form writes units in the recipe's language", async () => {
  const { unitLabel, unitLanguageOf } = await import('../src/lib/units.ts');
  assert.equal(unitLabel('can', unitLanguageOf('en', 'de'), 1), 'can');
  assert.equal(unitLabel('tbsp', unitLanguageOf('de', 'en'), 2), 'EL');
  // Not known yet, or a language the units have no names in: the app's
  assert.equal(unitLanguageOf(null, 'de'), 'de');
  assert.equal(unitLanguageOf('fr', 'en'), 'en');
});

test('a recipe goes on the grocery list in the units shown', () => {
  const recipe = {
    id: 'r1',
    title: 'Orecchiette',
    ingredients: [
      { amount: 16, unit: 'oz', name: 'cherry tomatoes, halved' },
      { amount: 0.75, unit: 'cup', name: 'olive oil' },
      { amount: 2, unit: 'tbsp', name: 'tomato paste' },
      { amount: 1, unit: '', name: '1-inch piece ginger' },
      { amount: null, unit: '', name: 'salt' },
    ],
  };
  const shown = (...args) => recipeGroceries(recipe, ...args).map((line) => [line.amount, line.unit, line.name]);
  assert.deepEqual(shown(1, 'metric', 'de'), [
    [455, 'g', 'cherry tomatoes'],
    [175, 'ml', 'olive oil'],
    [2, 'tbsp', 'tomato paste'],
    [1, '', '2,5-cm piece ginger'],
    [null, '', 'salt'],
  ]);
  // Scaled first, then converted and rounded once
  assert.deepEqual(shown(3, 'metric')[0], [1.25, 'kg', 'cherry tomatoes']);
  assert.deepEqual(shown(1)[0], [16, 'oz', 'cherry tomatoes']);
});

test('bought before', () => {
  let history = rememberBought([], [{ name: 'Milk', unit: '' }, { name: 'Flour', unit: 'g' }]);
  history = rememberBought(history, [{ name: 'milk', unit: 'l' }, { name: 'Oat milk', unit: '' }, { name: 'Mild cheese', unit: '' }]);
  assert.deepEqual(history.map((entry) => entry.name), ['Mild cheese', 'Oat milk', 'milk', 'Flour']);
  assert.deepEqual(boughtBeforeFor(history, 'mil', []).map((entry) => entry.name), ['Mild cheese', 'milk', 'Oat milk']);
  // What is still to buy is not suggested again
  assert.deepEqual(boughtBeforeFor(history, '', [grocery('Flour', 1, 'kg')]).map((entry) => entry.name), ['Mild cheese', 'Oat milk', 'milk']);
});

test('the atlas map has a box for every screen', async () => {
  const { atlasGroups } = await import('../src/lib/atlas/screens.ts');
  const { flowKeys } = await import('../src/lib/atlas/flow.ts');
  const screens = atlasGroups.flatMap((group) => group.screens.map((screen) => screen.key));
  assert.deepEqual(screens.filter((key) => !flowKeys.includes(key)), [], 'Add these screens to src/lib/atlas/flow.ts (and the arrow that leads to them)');
  assert.deepEqual(flowKeys.filter((key) => !screens.includes(key)), [], 'These boxes have no screen in src/lib/atlas/screens.ts');
});

test('short ingredient names', async () => {
  const { shortIngredientName } = await import('../src/lib/ingredientName.ts');
  assert.equal(shortIngredientName('(1-inch) piece fresh ginger, peeled and chopped'), 'piece fresh ginger');
  assert.equal(shortIngredientName('large head cauliflower (about 1¼ pounds), broken into florets'), 'large head cauliflower');
  assert.equal(shortIngredientName('garlic cloves'), 'garlic cloves');
  assert.equal(shortIngredientName('(optional)'), '(optional)');
  assert.equal(shortIngredientName('glatte Petersilie, (fein geschnitten, zum Garnieren)'), 'glatte Petersilie');
  assert.equal(shortIngredientName('parsley (finely chopped'), 'parsley');
});

test('ingredient names start a line with a capital only without an amount', async () => {
  const { shownIngredientName } = await import('../src/lib/ingredientName.ts');
  assert.equal(shownIngredientName('olive oil', true), 'olive oil');
  assert.equal(shownIngredientName('flat-leaf parsley', false), 'Flat-leaf parsley');
  assert.equal(shownIngredientName('glatte Petersilie', false), 'Glatte Petersilie');
  assert.equal(shownIngredientName('', false), '');
});

const { convertNameUnits } = await import('../src/lib/nameUnits.ts');

test('sizes in ingredient names follow the unit system', () => {
  assert.equal(convertNameUnits('can black beans', 'metric'), 'can black beans');
  assert.equal(convertNameUnits('14-ounce can chickpeas', 'written'), '14-ounce can chickpeas');
  assert.equal(convertNameUnits('14-ounce can chickpeas', 'metric'), '400-g can chickpeas');
  assert.equal(convertNameUnits('14 ounces canned tomatoes', 'metric'), '400 g canned tomatoes');
  assert.equal(convertNameUnits('(1-inch) piece ginger', 'metric'), '(2.5-cm) piece ginger');
  assert.equal(convertNameUnits('(1–2 inches) piece ginger', 'metric'), '(2.5–5 cm) piece ginger');
  assert.equal(convertNameUnits('1 1/2-inch piece ginger', 'metric'), '4-cm piece ginger');
  assert.equal(convertNameUnits('½ inch piece ginger', 'metric'), '1.5 cm piece ginger');
  assert.equal(convertNameUnits('2 pounds potatoes', 'metric'), '900 g potatoes');
  assert.equal(convertNameUnits('8 fl oz milk', 'metric'), '240 ml milk');
  assert.equal(convertNameUnits('2.5-cm piece ginger', 'us'), '1-inch piece ginger');
  assert.equal(convertNameUnits('400 g can tomatoes', 'us'), '14 oz can tomatoes');
  assert.equal(convertNameUnits('Cinnamon (ground)', 'metric'), 'Cinnamon (ground)');
  assert.equal(convertNameUnits('10 in the oven', 'metric'), '10 in the oven');
});

test("the model's answer: what it filled in, and the search cards", () => {
  const answer = JSON.stringify({
    found: true,
    language: 'DE',
    title: 'Käsespätzle',
    description: 'Spätzle mit Bergkäse.',
    servings: 4,
    prepTime: 20,
    cookTime: 25,
    ingredients: ['400 g Mehl', '', '150 ml Wasser', '30 g Butter'],
    ingredientGroups: [null, null, null, null],
    steps: ['Teig rühren.', 'Zwiebeln in der Butter braten.'],
    stepIngredients: [[1, 3], [4]],
    tags: ['Pasta', 'vegetarisch', 'käse', 'zu viel'],
    filled: { title: false, description: true, servings: true, prepTime: false, cookTime: true, ingredients: [4, 9], amounts: [{ ingredient: 3, was: 'Wasser' }, { ingredient: 4, was: 'Butter' }] },
    cards: {
      en: { title: 'CHEESE SPAETZLE', tags: ['pasta'], ingredients: ['400 g flour', '', '150 ml water', '30 g butter'], groups: [null, null, null, null] },
      de: { title: 'Käsespätzle', tags: [], ingredients: ['400 g Mehl'], groups: [] },
    },
  });
  const draft = draftFromModelAnswer(answer, null);
  assert.equal(draft.language, 'de');
  assert.deepEqual(draft.tags, ['pasta', 'vegetarisch', 'käse']);
  // The empty line is left out, so the numbers move: the butter (4) is the third kept ingredient
  assert.deepEqual(draft.filled, { description: true, servings: true, cookTime: true, ingredients: [2], amounts: [{ ingredient: 1, was: 'Wasser' }] });
  assert.deepEqual(draft.cards.en, { title: 'Cheese spaetzle', tags: ['pasta'], ingredients: ['400 g flour', '150 ml water', '30 g butter'], groups: [null, null, null] });
  // A card that doesn't have a line for every ingredient is left out
  assert.equal(draft.cards.de, undefined);
  // Nothing filled in: no `filled`
  assert.equal(draftFromModelAnswer(JSON.stringify({ found: true, title: 'X', ingredients: ['a'], steps: [], filled: { ingredients: [] } }), null).filled, undefined);
});

test('a recipe shown in another language', async () => {
  const { shownIn, missing, applyAnswer, translatedState, cardStamp, bodyStamp, translationRequest } = await import('../src/lib/translation.ts');
  const recipe = {
    id: 'r', title: 'Käsespätzle', description: 'Weich.', servings: 4, prepTime: null, cookTime: null,
    ingredients: [
      { id: 'a', amount: 400, unit: 'g', name: 'Mehl', group: 'Teig' },
      { id: 'b', amount: 1, unit: 'Messerspitze', name: 'Muskat' },
    ],
    steps: [{ text: 'Rühren.', ingredients: [{ ingredientId: 'a' }] }],
    imagePath: null, sourceNote: null, sourceUrl: null, tags: ['käse'], notes: null, rating: null,
    collectionId: null, addedBy: null, cookbookIds: [], language: 'de', translations: {},
    createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z',
  };
  // In its own language nothing is missing and nothing changes
  assert.deepEqual(missing(recipe, 'de'), { card: false, body: false });
  assert.equal(shownIn(recipe, 'de'), recipe);
  assert.deepEqual(missing(recipe, 'en'), { card: true, body: true });
  // A known unit isn't sent, one typed as text is
  assert.deepEqual(translationRequest(recipe, { card: true, body: false }).card.ingredients.map((item) => item.unit), ['', 'Messerspitze']);

  const stored = applyAnswer(recipe, 'en', {
    id: 'r',
    language: 'de',
    card: { title: 'Cheese spaetzle', tags: ['cheese'], ingredients: { a: { name: 'flour', group: 'Dough' }, b: { name: 'nutmeg', unit: 'pinch of the knife' } } },
    body: { description: 'Soft.', steps: ['Stir.'] },
  });
  const translated = { ...recipe, ...stored };
  assert.equal(translatedState(translated, 'en'), 'full');
  const shown = shownIn(translated, 'en');
  assert.equal(shown.title, 'Cheese spaetzle');
  assert.deepEqual(shown.ingredients, [
    { id: 'a', amount: 400, unit: 'g', name: 'flour', group: 'Dough' },
    { id: 'b', amount: 1, unit: 'pinch of the knife', name: 'nutmeg' },
  ]);
  assert.deepEqual(shown.steps, [{ text: 'Stir.', ingredients: [{ ingredientId: 'a' }] }]);
  assert.equal(shown.description, 'Soft.');

  // Changing a step leaves the card in use and the rest out until it is made again
  const edited = { ...translated, steps: [{ text: 'Gut rühren.' }] };
  assert.notEqual(bodyStamp(edited), bodyStamp(translated));
  assert.equal(cardStamp(edited), cardStamp(translated));
  assert.deepEqual(missing(edited, 'en'), { card: false, body: true });
  assert.equal(shownIn(edited, 'en').steps[0].text, 'Gut rühren.');
  assert.equal(shownIn(edited, 'en').title, 'Cheese spaetzle');

  // A recipe that turns out to be in the language asked for only gets its language
  const unknown = { ...recipe, language: null };
  assert.deepEqual(applyAnswer(unknown, 'de', { id: 'r', language: 'de' }), { language: 'de', translations: {} });
});

test('editing a recipe in its translation keeps the words of what was left as it was', async () => {
  const { shownIn, missing, applyAnswer, translationRequest, editedInTranslation } = await import('../src/lib/translation.ts');
  const base = {
    id: 'r', title: 'Käsespätzle', description: 'Weich und würzig.', servings: 4, prepTime: null, cookTime: null,
    ingredients: [
      { id: 'a', amount: 400, unit: 'g', name: 'Mehl', group: 'Teig' },
      { id: 'b', amount: 1, unit: 'Messerspitze', name: 'Muskat' },
    ],
    steps: [{ text: 'Mehl und Eier verrühren.' }, { text: 'Durch die Presse drücken.' }],
    imagePath: null, sourceNote: null, sourceUrl: null, tags: ['käse'], notes: null, rating: null,
    collectionId: null, addedBy: null, cookbookIds: [], language: 'de', translations: {},
    createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z',
  };
  const recipe = {
    ...base,
    ...applyAnswer(base, 'en', {
      id: 'r', language: 'de',
      card: { title: 'Cheese spaetzle', tags: ['cheese'], ingredients: { a: { name: 'flour', group: 'Dough' }, b: { name: 'nutmeg', unit: 'knife tip' } } },
      body: { description: 'Soft and savory.', steps: ['Mix flour and eggs.', 'Press through the press.'] },
    }),
  };
  const shown = shownIn(recipe, 'en');
  const input = ({ id, collectionId, addedBy, cookbookIds, createdAt, updatedAt, ...rest }) => rest;

  // Only an amount changed: the recipe stays German, word for word, and nothing is left to translate
  const amounts = editedInTranslation(recipe, 'en', input({ ...shown, ingredients: [{ ...shown.ingredients[0], amount: 500 }, shown.ingredients[1]] }));
  assert.equal(amounts.language, 'de');
  assert.equal(amounts.title, 'Käsespätzle');
  assert.deepEqual(amounts.steps.map((step) => step.text), base.steps.map((step) => step.text));
  assert.deepEqual(amounts.ingredients.map((item) => [item.amount, item.name, item.unit, item.group]), [[500, 'Mehl', 'g', 'Teig'], [1, 'Muskat', 'Messerspitze', undefined]]);
  const keptGerman = { ...recipe, ...amounts };
  assert.deepEqual(missing(keptGerman, 'en'), { card: false, body: false });
  assert.equal(shownIn(keptGerman, 'en').steps[1].text, 'Press through the press.');

  // One sentence changed: the English version is the recipe now, the German keeps every other word
  const steps = [shown.steps[0], { text: 'Press through a spaetzle press.' }, { text: 'Serve hot.' }];
  const changed = editedInTranslation(recipe, 'en', input({ ...shown, steps }));
  assert.equal(changed.language, 'en');
  const english = { ...recipe, ...changed };
  // The card had no change, so German has it at once; the steps only need the two new sentences
  assert.deepEqual(missing(english, 'de'), { card: false, body: true });
  assert.equal(shownIn(english, 'de').title, 'Käsespätzle');
  assert.equal(shownIn(english, 'de').ingredients[1].unit, 'Messerspitze');
  const request = translationRequest(english, { card: false, body: true }, 'de');
  assert.deepEqual(request.known, { 'Soft and savory.': 'Weich und würzig.', 'Mix flour and eggs.': 'Mehl und Eier verrühren.' });
  // Whatever the model makes of the known sentences, they stay as they were
  const answered = { ...english, ...applyAnswer(english, 'de', { id: 'r', language: 'en', body: { description: 'Zart und herzhaft.', steps: ['Mehl mit Eiern mischen.', 'Durch eine Spätzlepresse drücken.', 'Heiß servieren.'] } }) };
  assert.deepEqual(missing(answered, 'de'), { card: false, body: false });
  assert.equal(answered.translations.de.known, undefined);
  const german = shownIn(answered, 'de');
  assert.equal(german.description, 'Weich und würzig.');
  assert.deepEqual(german.steps.map((step) => step.text), ['Mehl und Eier verrühren.', 'Durch eine Spätzlepresse drücken.', 'Heiß servieren.']);

  // A recipe written in a language the app doesn't have becomes the version edited, as before
  const italian = { ...recipe, language: 'it' };
  assert.deepEqual(editedInTranslation(italian, 'en', input(shown)).translations, {});
});

test('translation requests and answers are checked', async () => {
  const { translationBody, answersFrom } = await import('../src/lib/recipeImport/translate.ts');
  const card = { title: 'Käsespätzle', tags: ['käse'], ingredients: [{ id: 'a', name: 'Mehl', unit: '', group: null }] };
  assert.equal(translationBody({ target: 'fr', recipes: [{ id: 'r', card }] }), null);
  assert.equal(translationBody({ target: 'en', recipes: [] }), null);
  assert.equal(translationBody({ target: 'en', recipes: [{ id: 'r' }] }), null);
  assert.ok(translationBody({ target: 'en', recipes: [{ id: 'r', card }] }));
  assert.ok(translationBody({ target: 'en', recipes: [{ id: 'r', card, known: { Mehl: 'flour' } }] }));
  assert.equal(translationBody({ target: 'en', recipes: [{ id: 'r', card, known: ['flour'] }] }), null);
  assert.equal(translationBody({ target: 'en', recipes: [{ id: 'r', card, known: { Mehl: 3 } }] }), null);

  const asked = [{ id: 'r', card, body: { description: null, steps: ['Rühren.', 'Kochen.'] } }, { id: 's', card }];
  const answers = answersFrom(
    JSON.stringify({
      recipes: [
        { id: 'r', language: 'de', card: { title: 'Cheese spaetzle', tags: ['cheese'], ingredients: [{ id: 'a', name: 'flour', unit: 'x', group: 'y' }] }, body: { description: 'Made up', steps: ['Stir.'] } },
        { id: 's', language: 'EN' },
        { id: 'z', language: 'de' },
      ],
    }),
    asked,
  );
  // The body with a step missing is left out, and nothing is added where nothing was given
  assert.deepEqual(answers, [
    { id: 'r', language: 'de', card: { title: 'Cheese spaetzle', tags: ['cheese'], ingredients: { a: { name: 'flour' } } } },
    { id: 's', language: 'en' },
  ]);
  assert.deepEqual(answersFrom('not json', asked), []);
});

test('grocery suggestions: history first, then the dictionary', () => {
  const history = rememberBought([], [{ name: 'Milk', unit: 'l', amount: 1 }, { name: 'Bananas', unit: '' }]);
  const dictionary = ['Mince', 'Milk', 'Mint', 'Oat milk', 'Äpfel', 'Butter'];
  // Nothing typed: what was bought before, the last first
  assert.deepEqual(grocerySuggestions(history, dictionary, '', []).map((s) => s.name), ['Bananas', 'Milk']);
  // Typed: history, then the dictionary, each name once; a word inside the name counts after the start
  const mi = grocerySuggestions(history, dictionary, 'Mi', []);
  assert.deepEqual(mi.map((s) => [s.name, s.source]), [['Milk', 'history'], ['Mince', 'dictionary'], ['Mint', 'dictionary'], ['Oat milk', 'dictionary']]);
  assert.deepEqual(mi[0].match, [0, 2]);
  assert.equal(mi[0].amount, 1);
  assert.deepEqual(mi[3].match, [4, 6]);
  // Without accents, and nothing that is on the list still to buy
  assert.deepEqual(grocerySuggestions([], dictionary, 'apf', []).map((s) => s.name), ['Äpfel']);
  // Another name for a thing suggests it under the name being typed ("cook" offers Cookies, not Biscuits)
  const words = [{ name: 'Karotten', also: ['Möhren', 'Gelbe Rüben'] }, { name: 'Kartoffeln', also: ['Erdäpfel'] }, 'Rüben', { name: 'Biscuits', also: ['cookies'] }];
  assert.deepEqual(grocerySuggestions([], words, 'möhr', []).map((s) => [s.name, s.match]), [['Möhren', [0, 4]]]);
  assert.deepEqual(grocerySuggestions([], words, 'erdä', []).map((s) => s.name), ['Erdäpfel']);
  assert.deepEqual(grocerySuggestions([], words, 'rüb', []).map((s) => s.name), ['Rüben', 'Gelbe Rüben']);
  assert.deepEqual(grocerySuggestions([], words, 'cook', []).map((s) => s.name), ['Cookies']);
  assert.deepEqual(grocerySuggestions([], words, 'bisc', []).map((s) => s.name), ['Biscuits']);
  // Nothing typed: staples after what was bought before, each once, and only what isn't on the list already
  assert.deepEqual(
    grocerySuggestions(history, dictionary, '', [grocery('eggs', null, ''), grocery('bananas', null, '')], ['Milk', 'Bread', 'Eggs']).map((s) => [s.name, s.source, s.onList]),
    [['Milk', 'history', false], ['Bread', 'dictionary', false]],
  );
  // Ticked off counts as not on the list: it is offered again
  assert.deepEqual(
    grocerySuggestions(history, dictionary, '', [grocery('bananas', null, '', { tickedAt: '2026-01-01' })]).map((s) => s.name),
    ['Bananas', 'Milk'],
  );
  // Exactly what was typed comes first, also after a longer name from the history
  assert.deepEqual(
    grocerySuggestions([{ name: 'Milk chocolate', unit: '' }], ['Milk', 'Mint'], 'milk', [grocery('milk', null, '')]).map((s) => [s.name, s.onList]),
    [['Milk', true], ['Milk chocolate', false]],
  );
  // What is still to buy stays, marked as on the list
  assert.deepEqual(
    grocerySuggestions(history, dictionary, 'mi', [grocery('milk', null, '')]).map((s) => [s.name, s.onList]),
    [['Milk', true], ['Mince', false], ['Mint', false], ['Oat milk', false]],
  );
});

test('writing a line on the list: what was typed first, then the names that go on from it', async () => {
  const { lineSuggestions, withSuggestion, typoDistance } = await import('../src/lib/groceries.ts');
  const history = [{ name: 'Oat milk', unit: 'l', amount: 1 }, { name: 'Coffee beans', unit: '' }];
  const dictionary = ['Bananas', 'Basil', 'Milk', 'Tomatoes', 'Chickpeas', 'Chili'];
  // What parseIngredientLine reads, enough for these lines: an amount and maybe a unit, then the name
  const line = (text) => {
    const found = text.match(/^(\d+)\s+(?:(g|l|ml)\s+)?(.*)$/);
    return found ? { text, amount: Number(found[1]), name: found[3] } : { text, amount: null, name: text };
  };
  const names = (result) => result.rows.map((row) => `${row.source[0]}:${row.name}`);

  // Return adds what was typed (first); Tab takes the first name, its rest shown in grey
  const ba = lineSuggestions(history, dictionary, line('ba'), []);
  assert.deepEqual(names(ba), ['t:ba', 'd:Bananas', 'd:Basil']);
  assert.equal(ba.tab, 1);
  assert.equal(ba.ghost, 'nanas');
  // Never an amount from last time
  assert.ok(!('amount' in lineSuggestions(history, dictionary, line('oat'), []).rows[1]));
  // An unknown word: only itself, which Tab takes too
  assert.deepEqual(lineSuggestions(history, dictionary, line('quark'), []), { rows: [{ name: 'quark', source: 'typed', match: null, onList: false }], tab: 0, ghost: '' });
  // Exactly a name: no row of its own for what was typed
  assert.deepEqual(names(lineSuggestions(history, dictionary, line('milk'), [])), ['d:Milk', 'h:Oat milk']);
  // An amount stays with the line and searches by the name
  const chi = lineSuggestions(history, dictionary, line('2 chi'), []);
  assert.deepEqual(names(chi), ['t:2 chi', 'd:Chickpeas', 'd:Chili']);
  assert.equal(chi.ghost, 'ckpeas');
  assert.equal(withSuggestion(line('2 chi'), 'Chickpeas', 'en'), '2 chickpeas');
  assert.equal(withSuggestion(line('500 g zwi'), 'Zwiebeln', 'de'), '500 g Zwiebeln');
  assert.equal(withSuggestion(line('ba'), 'Bananas', 'en'), 'Bananas');
  // On the list already: marked (Tab adds nothing there)
  assert.deepEqual(lineSuggestions(history, dictionary, line('mi'), [grocery('milk', null, '')]).rows.map((row) => [row.name, row.onList]), [['mi', false], ['Milk', true], ['Oat milk', false]]);
  // Names with a later word that starts with it come after, but Tab only finishes one that starts with it
  const mil = lineSuggestions(history, dictionary, line('mil'), []);
  assert.deepEqual(names(mil), ['t:mil', 'd:Milk', 'h:Oat milk']);
  assert.equal(mil.tab, 1);
  const dum = lineSuggestions([], ['Frozen dumplings'], line('dumplings'), []);
  assert.deepEqual(names(dum), ['t:dumplings', 'd:Frozen dumplings']);
  assert.equal(dum.tab, 0);
  assert.equal(dum.ghost, '');
  // A plain name comes before the longer ones it begins, also when those were bought before; nothing else moves
  const bread = lineSuggestions([{ name: 'Bread rolls', unit: '' }, { name: 'Breadcrumbs', unit: '' }, { name: 'Brie', unit: '' }], ['Bread', 'Broccoli'], line('br'), [], { limit: 4 });
  assert.deepEqual(names(bread), ['t:br', 'd:Bread', 'h:Bread rolls', 'h:Breadcrumbs']);
  assert.equal(bread.ghost, 'ead');
  // Exactly a name already: Tab still finishes the first longer one (Return adds what was typed)
  const bre = lineSuggestions([{ name: 'Bre', unit: '' }], ['Bread'], line('bre'), []);
  assert.deepEqual(names(bre), ['h:Bre', 'd:Bread']);
  assert.equal(bre.tab, 1);
  assert.equal(bre.ghost, 'ad');
  // Tab finishes what was added most often (twice or more), and the next one when that is on the list already
  let often = rememberBought([], [{ name: 'Mince', unit: 'g' }]);
  for (let week = 0; week < 3; week++) often = rememberBought(often, [{ name: 'Milk', unit: 'l' }]);
  often = rememberBought(often, [{ name: 'Mint', unit: '' }]);
  assert.deepEqual(often.map((entry) => [entry.name, entry.times]), [['Mint', 1], ['Milk', 3], ['Mince', 1]]);
  // Ticking off moves it to the front without counting it
  assert.equal(rememberBought(often, [{ name: 'Milk', unit: 'l' }], { added: false })[0].times, 3);
  const mi = lineSuggestions(often, [], line('mi'), []);
  assert.equal(mi.rows[mi.tab].name, 'Milk');
  assert.equal(mi.ghost, 'lk');
  const miListed = lineSuggestions(often, ['Milk'], line('mi'), [grocery('Milk', 1, 'l')]);
  assert.equal(miListed.rows[miListed.tab].name, 'Mint');
  // Bought once outranks nothing: the plain name still comes first
  assert.equal(lineSuggestions([{ name: 'Bread rolls', unit: '', times: 1 }], ['Bread'], line('bre'), []).ghost, 'ad');
  assert.equal(lineSuggestions([{ name: 'Bread rolls', unit: '', times: 4 }], ['Bread'], line('bre'), []).ghost, 'ad rolls');
  // Not a typo
  assert.deepEqual(names(lineSuggestions(history, dictionary, line('tomatos'), [])), ['t:tomatos']);
  assert.deepEqual(names(lineSuggestions(history, dictionary, line('xq'), [])), ['t:xq']);
  assert.equal(typoDistance('bnanas', 'bananas'), 1);
  assert.equal(typoDistance('mlik', 'milk'), 1);
  assert.equal(typoDistance('abc', 'xyz', 1), 2);
  // Nothing typed: nothing (the card opens once something is)
  assert.deepEqual(lineSuggestions(history, dictionary, line('  '), []), { rows: [], tab: null, ghost: '' });

  // Changing a line: its own name is offered like any other (not as on the list); no other names on the list already
  assert.deepEqual(names(lineSuggestions(history, dictionary, line('1 l milk'), [grocery('milk', 1, 'l')], { editing: 'milk' })), ['d:Milk', 'h:Oat milk']);
  // Other names on the list are left out; its own name is offered again (a letter deleted by mistake), not as on the list
  const own = lineSuggestions(history, [...dictionary, 'Mint'], line('1 l mi'), [grocery('milk', 1, 'l'), grocery('mint', null, '')], { editing: 'milk' });
  assert.deepEqual(names(own), ['t:1 l mi', 'd:Milk', 'h:Oat milk']);
  assert.equal(own.rows[1].onList, false);
  assert.equal(own.ghost, 'lk');
});

test('the grocery dictionary: household things and a few brands, the plain words first', async () => {
  const { lineSuggestions } = await import('../src/lib/groceries.ts');
  const { dictionaryIn } = await import('../src/lib/groceryDictionary.ts');
  const line = (text) => ({ text, amount: null, name: text });
  const tabIn = (language, text) => {
    const found = lineSuggestions([], dictionaryIn(language), line(text), []);
    return found.rows[found.tab].name;
  };
  // A brand is found under its own name, in both languages
  assert.equal(tabIn('de', 'phil'), 'Philadelphia');
  assert.equal(tabIn('en', 'phil'), 'Philadelphia');
  assert.equal(tabIn('de', 'uh'), 'Uhu');
  // and never under the plain word: cream cheese stays cream cheese
  assert.ok(!lineSuggestions([], dictionaryIn('de'), line('frischkä'), []).rows.some((row) => row.name === 'Philadelphia'));
  // The plain words come before the brands that start the same way
  assert.equal(tabIn('en', 'tem'), 'Tempeh');
  assert.equal(tabIn('de', 'mag'), 'Magermilch');
  assert.equal(tabIn('de', 'magg'), 'Maggi');
  // The odd things for the house
  assert.equal(tabIn('en', 'stick'), 'Sticky tape');
  assert.equal(tabIn('de', 'klebe'), 'Kleber');
  // A brand only in the language where it's said: Sellotape in English, Tixo in German
  const has = (language, name) => dictionaryIn(language).some((word) => word.name === name);
  assert.ok(has('en', 'Sellotape') && !has('de', 'Sellotape'));
  assert.ok(has('de', 'Tixo') && !has('en', 'Tixo'));
  assert.ok(has('de', 'Tempo') && !has('en', 'Tempo'));
  // and a thing only where it's sold: Spekulatiusgewürz isn't mixed spice
  assert.ok(has('en', 'Mixed spice') && has('de', 'Spekulatiusgewürz') && !has('de', 'Mixed spice'));
  // What no market buys is gone; what is rare comes after the common words ("mor": Mortadella before Morels)
  assert.ok(!has('en', 'Kalettes') && !has('en', 'Nivea') && !has('de', 'Nivea'));
  assert.equal(tabIn('en', 'mor'), 'Mortadella');
  // Regional names find their entry, written as typed
  const offered = (language, text) => lineSuggestions([], dictionaryIn(language), line(text), []).rows.map((row) => row.name);
  assert.ok(offered('en', 'garbanzo').includes('Garbanzo beans'));
  assert.ok(offered('de', 'kren').includes('Kren'));
  assert.ok(offered('de', 'rüebli').includes('Rüebli'));
  // under their American names too, offered under the dictionary's own
  assert.equal(tabIn('en', 'cotton sw'), 'Cotton swabs');
  assert.equal(tabIn('en', 'diap'), 'Diapers');
});

test('ticked rows stay in place while the list is open, the newest at the end', async () => {
  const { groceryRows } = await import('../src/lib/groceries.ts');
  const at = (minute) => `2026-12-01T10:0${minute}:00.000Z`;
  const items = [
    grocery('milk', null, '', { id: 'milk', createdAt: at(1) }),
    grocery('bread', null, '', { id: 'bread', createdAt: at(2), tickedAt: at(5) }),
    grocery('eggs', null, '', { id: 'eggs', createdAt: at(3) }),
    grocery('butter', null, '', { id: 'butter', createdAt: at(0), tickedAt: at(4) }),
  ];
  const shown = (rows) => rows.map((row) => `${row.name}${row.ticked ? '✓' : ''}`);
  const kept = groceryRows(items, null, { order: 'newestLast', keepInPlace: new Set(['bread']) });
  assert.deepEqual(shown(kept.open), ['milk', 'bread✓', 'eggs']);
  assert.deepEqual(shown(kept.ticked), ['butter✓']);
  // Left and back: it folds away
  const later = groceryRows(items, null, { order: 'newestLast' });
  assert.deepEqual(shown(later.open), ['milk', 'eggs']);
  assert.deepEqual(shown(later.ticked), ['bread✓', 'butter✓']);
});

test('what was ticked off goes after a week, and only the 30 most recent stay', async () => {
  const { staleTicked } = await import('../src/lib/groceries.ts');
  const now = Date.parse('2026-12-10T12:00:00.000Z');
  const daysAgo = (days) => new Date(now - days * 24 * 60 * 60 * 1000).toISOString();
  const items = [
    grocery('milk', null, '', { id: 'milk' }),
    grocery('bread', null, '', { id: 'bread', tickedAt: daysAgo(1) }),
    grocery('butter', null, '', { id: 'butter', tickedAt: daysAgo(8) }),
    grocery('eggs', null, '', { id: 'eggs', tickedAt: daysAgo(6.9) }),
  ];
  // Never what is still to buy; only what was ticked more than 7 days ago
  assert.deepEqual(staleTicked(items, now), ['butter']);
  // What is kept in place on the open list stays, whenever it was ticked
  assert.deepEqual(staleTicked(items, now, ['butter']), []);
  // Past the 30 most recently ticked, even when recent: the oldest go
  const many = Array.from({ length: 33 }, (_, index) => grocery(`item ${index}`, null, '', { id: `i${index}`, tickedAt: daysAgo(index / 10) }));
  assert.deepEqual(staleTicked(many, now), ['i30', 'i31', 'i32']);
});

test('the recently ticked off show each name once, the last ticked', async () => {
  const { groceryRows, staleTicked } = await import('../src/lib/groceries.ts');
  const now = Date.parse('2026-12-10T12:00:00.000Z');
  const hoursAgo = (hours) => new Date(now - hours * 60 * 60 * 1000).toISOString();
  const items = [
    grocery('Salt', null, '', { id: 'salt-old', tickedAt: hoursAgo(5) }),
    grocery('bread', null, '', { id: 'bread', tickedAt: hoursAgo(3) }),
    grocery('salt', 1, 'kg', { id: 'salt-new', tickedAt: hoursAgo(1) }),
    grocery('flour', 500, 'g', { id: 'flour-a', recipeId: 'a', tickedAt: hoursAgo(2) }),
    grocery('flour', 200, 'g', { id: 'flour-b', recipeId: 'b', tickedAt: hoursAgo(4) }),
  ];
  const { ticked } = groceryRows(items);
  assert.deepEqual(ticked.map((row) => `${row.amount ?? ''}${row.name}`), ['1salt', '700flour', 'bread']);
  assert.deepEqual(ticked[0].duplicates?.map((item) => item.id), ['salt-old']);
  // A recipe's row is one row, not duplicates of itself
  assert.equal(ticked[1].duplicates, undefined);
  // Opening the list tidies the hidden ones away
  assert.deepEqual(staleTicked(items, now), ['salt-old']);
});

test('a plain name comes before the longer ones made from it, a plural ending or not', async () => {
  const { lineSuggestions } = await import('../src/lib/groceries.ts');
  const { dictionaryIn } = await import('../src/lib/groceryDictionary.ts');
  const names = (typed, language) => lineSuggestions([], dictionaryIn(language), { text: typed, amount: null, name: typed }, []).rows.map((row) => row.name);
  const en = names('peanu', 'en');
  assert.ok(en.indexOf('Peanuts') < en.indexOf('Peanut butter'), en.join(', '));
  assert.equal(lineSuggestions([], dictionaryIn('en'), { text: 'peanu', amount: null, name: 'peanu' }, []).ghost, 'ts');
  const de = names('erdnu', 'de');
  assert.ok(de.indexOf('Erdnüsse') < de.indexOf('Erdnussbutter'), de.join(', '));
});

test('the grocery dictionary has each name once', async () => {
  const { groceryDictionary, dictionaryIn } = await import('../src/lib/groceryDictionary.ts');
  for (const language of ['en', 'de']) {
    const names = groceryDictionary.flatMap((entry) => (entry[language] === null ? [] : [entry[language].toLocaleLowerCase()]));
    assert.deepEqual(names.filter((name, index) => names.indexOf(name) !== index), [], language);
    // Another name is never an entry of its own
    const others = dictionaryIn(language).flatMap((word) => word.also.map((name) => name.toLocaleLowerCase()));
    assert.deepEqual(others.filter((name) => names.includes(name)), [], language);
  }
});

test('selecting several rows', async () => {
  const { allShownSelected, toggleShown, toggleOne, stillThere } = await import('../src/lib/selection.ts');
  const none = new Set();
  assert.equal(allShownSelected(none, []), false);
  assert.equal(allShownSelected(new Set(['a']), ['a']), true);
  // Select all adds what is shown and keeps what a filter hides
  assert.deepEqual([...toggleShown(new Set(['x']), ['a', 'b'])].sort(), ['a', 'b', 'x']);
  // Once all of it is selected, it selects none of it, but keeps the hidden ones
  assert.deepEqual([...toggleShown(new Set(['a', 'b', 'x']), ['a', 'b'])], ['x']);
  assert.deepEqual([...toggleOne(new Set(['a']), 'a')], []);
  assert.deepEqual([...toggleOne(new Set(['a']), 'b')].sort(), ['a', 'b']);
  assert.deepEqual([...stillThere(new Set(['a', 'gone']), ['a', 'b'])], ['a']);
});

const { stepTimes, withTimes } = await import('../src/lib/stepTimes.ts');

test('times in a step', () => {
  const one = (text) => stepTimes(text).map(({ seconds, maxSeconds }) => [seconds, maxSeconds]);
  assert.deepEqual(one('Bake for 25 minutes, until golden.'), [[1500, 1500]]);
  assert.deepEqual(one('Simmer 8–10 minutes.'), [[480, 600]]);
  assert.deepEqual(one('Simmer 8-10 min.'), [[480, 600]]);
  assert.deepEqual(one('Rest for 5 to 10 minutes'), [[300, 600]]);
  assert.deepEqual(one('1 Std. ruhen lassen'), [[3600, 3600]]);
  assert.deepEqual(one('10 bis 12 Minuten backen'), [[600, 720]]);
  assert.deepEqual(one('Cook for 1 hour 30 minutes.'), [[5400, 5400]]);
  assert.deepEqual(one('1 Stunde und 30 Minuten garen'), [[5400, 5400]]);
  assert.deepEqual(one('leave for at least an hour'), [[3600, 3600]]);
  assert.deepEqual(one('eine halbe Stunde quellen lassen'), [[1800, 1800]]);
  assert.deepEqual(one('half an hour'), [[1800, 1800]]);
  assert.deepEqual(one('1½ Stunden schmoren'), [[5400, 5400]]);
  assert.deepEqual(one('30 s pürieren, dann 2 Minuten ruhen lassen'), [[30, 30], [120, 120]]);
  // No time: a temperature, a size, a word that only starts like a unit, a lone letter, more than a day
  assert.deepEqual(one('Heat the oven to 175 °C, a 20 cm tin.'), []);
  assert.deepEqual(one('Add 2 eggs and 3 mint leaves.'), []);
  assert.deepEqual(one('Take a s and an h.'), []);
  assert.deepEqual(one('Marinate for 48 hours.'), []);
  assert.deepEqual(one('Reduce for 2 minutes.'), [[120, 120]]);
  assert.deepEqual(
    withTimes('Bake 25 minutes, then rest.').map((part) => part.text),
    ['Bake ', '25 minutes', ', then rest.'],
  );
});

const { addMinute, addRest, byStep, formatLeft, isDone, newTimer, pause, progress, remaining, resume } = await import('../src/lib/cookingTimer.ts');

test('a cooking timer', () => {
  const alert = { title: 'Shakshuka', body: 'Step 2', channel: 'Timers' };
  const start = 1_000_000;
  const timer = newTimer({ id: 'a', recipeId: 'r', recipeTitle: 'Shakshuka', step: 1, label: '8–10 minutes', seconds: 480, maxSeconds: 600, alert }, start);
  assert.equal(remaining(timer, start + 60_000), 420_000);
  assert.equal(formatLeft(remaining(timer, start + 60_000)), '7:00');
  assert.equal(formatLeft(1), '0:01');
  assert.equal(formatLeft(3_725_000), '1:02:05');
  assert.equal(progress(timer, start + 240_000), 0.5);
  // Paused, it keeps what is left; resumed, it ends that much later
  const paused = pause(timer, start + 60_000);
  assert.equal(paused.endsAt, null);
  assert.equal(remaining(paused, start + 600_000), 420_000);
  assert.equal(resume(paused, start + 600_000).endsAt, start + 600_000 + 420_000);
  // One more minute while running, and once up a new minute from now
  assert.equal(addMinute(timer, start).endsAt, start + 540_000);
  const up = start + 500_000;
  assert.ok(isDone(timer, up));
  assert.deepEqual([addMinute(timer, up).endsAt, addMinute(timer, up).total], [up + 60_000, 60_000]);
  // The rest of the range, once
  const rest = addRest(timer, up);
  assert.deepEqual([rest.endsAt, rest.rest], [up + 120_000, 0]);
  assert.equal(addRest(rest, up), rest);
  // As the steps come, the recipe started first first
  const later = newTimer({ id: 'b', recipeId: 'r', recipeTitle: 'Shakshuka', step: 3, label: '1 hour', seconds: 3600, maxSeconds: 3600, alert }, start - 10_000);
  const soon = newTimer({ id: 'c', recipeId: 'r', recipeTitle: 'Shakshuka', step: 0, label: '1 minute', seconds: 60, maxSeconds: 60, alert }, start);
  const other = newTimer({ id: 'd', recipeId: 'q', recipeTitle: 'Dal', step: 0, label: '1 minute', seconds: 60, maxSeconds: 60, alert }, start + 5_000);
  assert.deepEqual(byStep([other, later, timer, soon]).map((each) => each.id), ['c', 'a', 'b', 'd']);
});

const { hasProgress, keepFor, liveProgress } = await import('../src/lib/cookingProgressRules.ts');

test('cooking progress', () => {
  const saved = { stamp: 'v1', ticks: { 0: true }, servings: 4, cooking: true, touchedAt: 0 };
  assert.equal(liveProgress(saved, 'v1', keepFor - 1, false), saved);
  // Gone after three hours, unless a timer of the recipe is still there; gone once the recipe was edited
  assert.equal(liveProgress(saved, 'v1', keepFor + 1, false), null);
  assert.equal(liveProgress(saved, 'v1', keepFor + 1, true), saved);
  assert.equal(liveProgress(saved, 'v2', 1, true), null);
  assert.equal(liveProgress(undefined, 'v1', 1, false), null);
  assert.ok(hasProgress({ ticks: {}, servings: null, cooking: true }));
  assert.ok(!hasProgress({ ticks: { 2: false }, servings: null, cooking: false }));
  assert.ok(hasProgress({ ticks: {}, swaps: { 1: { name: 'milk', without: true, lines: [], changes: [] } }, servings: null, cooking: false }));
});

test('substitutes: the request and the model’s answer', async () => {
  const { substitutesBody, substitutesFrom } = await import('../src/lib/recipeImport/substitutes.ts');
  const asked = {
    language: 'en', country: 'GB', title: 'Curry', servings: 2, index: 1,
    ingredients: ['2 cans butter beans', '400 ml coconut milk'],
    steps: ['Boil the oil.', 'Add the beans and coconut milk.'],
  };
  assert.deepEqual(substitutesBody(asked), asked);
  assert.ok(substitutesBody({ ...asked, country: null, servings: null }));
  for (const wrong of [{ country: 'gb' }, { country: undefined }, { index: 2 }, { index: 0.5 }, { language: 'fr' }, { ingredients: 'milk' }, { steps: [1] }, { servings: 0 }]) {
    assert.equal(substitutesBody({ ...asked, ...wrong }), null, JSON.stringify(wrong));
  }
  assert.equal(substitutesBody(null), null);

  const from = (data) => substitutesFrom(typeof data === 'string' ? data : JSON.stringify(data), asked);
  const cream = { lines: ['250 ml double cream', '150 ml water'], water: null, note: '**Creamy**.', changes: [{ step: 2, words: 'coconut milk,', use: '{250 ml} cream', advice: null }] };
  const answer = from({
    does: 'It is **creamy**. Without it, thin.',
    place: 'the UK',
    substitutes: [
      cream,
      // The same thing again, one without a line, and one whose words and step aren't in the recipe
      { ...cream, lines: ['400 ml double cream'] },
      { lines: [], note: 'Nothing.' },
      { lines: ['400 ml oat milk'], note: 'Mild.', changes: [{ step: 9, advice: 'Stir.' }, { step: 1, words: 'milk', use: 'oat milk' }] },
      ...['a', 'b', 'c', 'd'].map((name) => ({ lines: [`1 cup ${name}`], note: 'Fine.', changes: [] })),
    ],
    without: { needed: false, note: 'Use {350 ml} water.', changes: [{ step: 2, words: 'coconut milk', use: null, advice: null }] },
  });
  assert.equal(answer.substitutes.length, 5);
  // Water is no ingredient, amounts and stars stay out of the step
  assert.deepEqual(answer.substitutes[0], { lines: ['250 ml double cream'], water: '150 ml water', note: 'Creamy.', changes: [{ step: 1, words: 'coconut milk', use: 'cream' }] });
  // What the model left out is written in: the words the others cross out, and the way around in its step
  assert.deepEqual(answer.substitutes[1].changes, [{ step: 1, words: 'coconut milk', use: 'oat milk' }]);
  assert.deepEqual(answer.without, { needed: false, note: 'Use {350 ml} water.', changes: [{ step: 1, words: 'coconut milk', advice: 'Use {350 ml} water.' }] });
  assert.deepEqual(from({ does: 'x', substitutes: [], without: { needed: true, note: 'No.', changes: [{ step: 1, advice: 'y' }] } }), { does: 'x', substitutes: [], without: { needed: true, note: 'No.', changes: [] } });
  // Someone without eggs has no yolks
  const eggs = substitutesFrom(JSON.stringify({ does: 'x', substitutes: [{ lines: ['2 Eigelb', '2 Eiweiß'], note: 'y' }, { lines: ['2 EL Speisestärke'], note: 'y' }], without: { note: 'z' } }), { ...asked, ingredients: ['2 Eier'], index: 0 });
  const yolks = substitutesFrom(JSON.stringify({ does: 'x', substitutes: [{ lines: ['1 egg'], note: 'y' }], without: { note: 'z' } }), { ...asked, ingredients: ['2 egg yolks'], index: 0 });
  assert.equal(yolks.substitutes.length, 1);
  assert.deepEqual(eggs.substitutes.map((each) => each.lines), [['2 EL Speisestärke']]);
  for (const wrong of ['no JSON', 'null', '[]', { does: 'x' }, { substitutes: [], without: { note: 'x' } }]) assert.equal(from(wrong), null);
});

test('substitutes: what they change on the page', async () => {
  const { changedStep, chosenIn, requestKey, strongParts, swapOut, swapWith, swappedIngredients, wordsAt, writeAmounts } = await import('../src/lib/substitutes.ts');
  const { substituteTexts, swapItems, swapRow, swapSentence } = await import('../src/lib/swapText.ts');
  const { parseIngredientLine } = await import('../src/lib/ingredient.ts');
  assert.equal(wordsAt('Boil the Oil.', 'oil'), 9);
  assert.equal(wordsAt('Boil it.', 'oil'), -1);
  assert.equal(wordsAt('Die Öle.', 'öle'), 4);
  const text = (parts) => parts?.map(({ text: words, mark }) => (mark === 'crossed' ? `~${words}~` : mark ? `*${words}*` : words)).join('');
  assert.equal(text(changedStep('Add Coconut milk and stir.', [{ step: 0, words: 'coconut milk', use: 'stock', advice: 'Then the cream.' }])), 'Add ~Coconut milk~ *stock* and stir. *Then the cream.*');
  assert.equal(text(changedStep('Add milk.', [{ step: 0, words: 'milk' }])), 'Add ~milk~.');
  // Two swaps in one step; words that aren't there change nothing
  assert.equal(text(changedStep('Milk and eggs.', [{ step: 0, words: 'milk', use: 'eggs' }, { step: 0, words: 'eggs', use: 'tofu' }])), '~Milk~ *eggs* and ~eggs~ *tofu*.');
  assert.equal(changedStep('Stir.', [{ step: 0, words: 'milk', use: 'tofu' }]), null);
  assert.equal(changedStep('Stir.', []), null);
  assert.equal(text(changedStep('Half the milk, then the rest of the milk.', [{ step: 0, words: 'milk', use: 'stock' }])), 'Half the ~milk~ *stock*, then the rest of the ~milk~ *stock*.');
  assert.deepEqual(strongParts('**A** b'), [{ text: 'A', strong: true }, { text: ' b', strong: false }]);
  assert.equal(writeAmounts('Use {1 l} and {2 l}.', (amount) => `<${amount}>`), 'Use <1 l> and <2 l>.');

  const t = (key, values = {}) => ({ 'swap.and': `${values.first} and ${values.last}`, 'swap.inWater': `${values.amount}, in ${values.water}`})[key];
  const shown = { t, language: 'en', factor: 2, system: 'metric' };
  const cream = { lines: ['250 ml double cream', '150 ml stock'], note: 'Creamy.', changes: [] };
  const cashew = { lines: ['3 tbsp cashew butter'], water: '350 ml water', note: 'Nutty.', changes: [] };
  assert.deepEqual(substituteTexts(cream, { ...shown, factor: 1 }), { title: 'Double cream and stock', amounts: '250 ml double cream, 150 ml stock.' });
  assert.deepEqual(substituteTexts(cashew, { ...shown, factor: 1 }), { title: 'Cashew butter', amounts: '3 tbsp, in 350 ml water.' });
  assert.deepEqual(substituteTexts({ lines: ['300 g potatoes, in small cubes'] }, { ...shown, factor: 1 }), { title: 'Potatoes', amounts: '300 g, in small cubes.' });
  assert.equal(substituteTexts({ lines: ['200 g smoked (or plain) tofu'] }, { ...shown, factor: 1 }).amounts, '200 g, smoked (or plain) tofu.');
  // For the servings shown, and a step's share of it
  assert.deepEqual(swapRow(swapWith('coconut milk', cream), shown), { value: '500 ml', label: 'double cream and 300 ml stock' });
  // Left out, its row says how to do without it
  assert.equal(swapOut('coconut milk', { needed: false, note: 'Use water.', changes: [] }).note, 'Use water.');
  assert.equal(swapItems(cream, { ...shown, factor: 1 }, 0.5)[0].amount, '125 ml');
  assert.equal(swapSentence('Use {350 ml} water.', shown), 'Use 700 ml water.');

  const answer = { does: '', substitutes: [cream, cashew], without: { needed: false, note: '', changes: [] } };
  assert.equal(chosenIn(answer, swapWith('milk', cashew)), 1);
  assert.equal(chosenIn(answer, swapOut('milk', answer.without)), 'none');
  assert.equal(chosenIn(answer, undefined), null);
  // Sharing and the grocery list: what is cooked with, without the water
  const ingredients = [{ id: 'a', name: 'coconut milk', amount: 400, unit: 'ml' }, { id: 'b', name: 'salt', amount: null, unit: null }];
  const names = (swaps) => swappedIngredients(ingredients, swaps, parseIngredientLine).map(({ name }) => name);
  assert.deepEqual(names({}), ['coconut milk', 'salt']);
  assert.deepEqual(names({ 0: swapWith('coconut milk', cashew) }), ['cashew butter', 'salt']);
  assert.deepEqual(names({ 0: swapWith('coconut milk', cream), 1: swapOut('salt', answer.without) }), ['double cream', 'stock']);
  assert.notEqual(requestKey({ country: 'AT' }), requestKey({ country: 'GB' }));
});

test('a plain name comes before longer ones that start with it', async () => {
  const { lineSuggestions } = await import('../src/lib/groceries.ts');
  const { dictionaryIn } = await import('../src/lib/groceryDictionary.ts');
  for (const [language, typed, plain] of [['en', 'chees', 'Cheese'], ['de', 'käs', 'Käse'], ['en', 'juic', 'Juice']]) {
    const found = lineSuggestions([], dictionaryIn(language), { text: typed, amount: null, name: typed }, []);
    assert.equal(found.rows[found.tab].name, plain, `${typed} → ${found.rows.map((row) => row.name).join(', ')}`);
  }
});

test('the link a person copied', async () => {
  const { firstWebAddress, isOwnLink, linkToOffer, sameLink } = await import('../src/lib/copiedLinkRules.ts');
  assert.equal(firstWebAddress('https://www.chefkoch.de/rezepte/1234/pasta.html'), 'https://www.chefkoch.de/rezepte/1234/pasta.html');
  // TikTok and Instagram put words around it
  assert.equal(firstWebAddress('Look at this! https://vm.tiktok.com/ZGabc123/ #pasta'), 'https://vm.tiktok.com/ZGabc123/');
  assert.equal(firstWebAddress('Lemon pasta (https://example.com/pasta).'), 'https://example.com/pasta');
  assert.equal(firstWebAddress('See https://en.wikipedia.org/wiki/Pasta_(dish).'), 'https://en.wikipedia.org/wiki/Pasta_(dish)');
  assert.equal(firstWebAddress('»https://example.com/a«'), 'https://example.com/a');
  assert.equal(firstWebAddress('Try https://example.com/pasta…'), 'https://example.com/pasta');
  assert.equal(firstWebAddress('first https://a.com/1 then https://b.com/2'), 'https://a.com/1');
  assert.equal(firstWebAddress('200 g spaghetti'), null);
  assert.equal(firstWebAddress('www.example.com'), null);
  assert.equal(firstWebAddress('http://localhost'), null);

  assert.equal(isOwnLink('https://recipe-buddy.expo.app/sent/abc'), true);
  assert.equal(isOwnLink('https://recipe-buddy--dev.expo.app/invite/x'), true);
  assert.equal(isOwnLink('https://www.chefkoch.de/'), false);

  assert.equal(linkToOffer('https://recipe-buddy.expo.app/sent/abc', null), null);
  assert.equal(linkToOffer('https://example.com/pasta', 'https://EXAMPLE.com/pasta/'), null);
  assert.equal(linkToOffer('https://example.com/pasta', 'https://example.com/other'), 'https://example.com/pasta');
  assert.equal(sameLink('https://example.com/a?x=1', 'https://example.com/a?x=2'), false);
});

test('a share from another app opens the Add page; other links go on as they came', async () => {
  const { redirectSystemPath } = await import('../src/app/+native-intent.ts');
  assert.match(redirectSystemPath({ path: 'recipebuddy://expo-sharing', initial: true }), /^\/add\?shared=\d+$/);
  assert.equal(redirectSystemPath({ path: 'https://recipe-buddy.expo.app/sent/abc', initial: false }), 'https://recipe-buddy.expo.app/sent/abc');
  assert.equal(redirectSystemPath({ path: '/recipe/1', initial: false }), '/recipe/1');
});

test("the browser extension's hand-off: the address and the page, in the fragment", async () => {
  const { decodeHandoff, encodeHandoff } = await import('../src/lib/extensionHandoff.ts');
  const handoff = { url: 'https://example.com/rezepte/käsespätzle', page: '<title>Käsespätzle – „Omas“ 🧀</title>' };
  const hash = encodeHandoff(handoff);
  assert.match(hash, /^#extension=[A-Za-z0-9_-]+$/);
  assert.deepEqual(decodeHandoff(hash), handoff);
  assert.equal(decodeHandoff('#extension=not-base64!'), null);
  assert.equal(decodeHandoff('#other'), null);
  assert.equal(decodeHandoff(encodeHandoff({ url: 'javascript:alert(1)', page: '<p>x</p>' })), null);
  assert.equal(decodeHandoff(encodeHandoff({ url: 'https://example.com/', page: '' })), null);
  assert.equal(decodeHandoff(encodeHandoff({ url: 'https://example.com/', page: 'x'.repeat(200_001) })), null);
});

test("the browser extension's job: only two names in the address, and nothing else is taken for one", async () => {
  const { decodeHandoff, decodeJob, encodeJob } = await import('../src/lib/extensionHandoff.ts');
  const job = { extension: 'abcdefghijklmnopabcdefghijklmnop', job: '0b7c9c1e-7f0a-4d52-9a55-3f2f1f6f2a10' };
  assert.deepEqual(decodeJob(encodeJob(job)), job);
  assert.equal(decodeHandoff(encodeJob(job)), null);
  for (const hash of ['', '#extension-job=', '#extension-job=short.0b7c9c1e-7f0a-4d52-9a55-3f2f1f6f2a10', `${encodeJob(job)}&x`]) assert.equal(decodeJob(hash), null);
});

test('a page the browser extension handed over is read instead of fetched', async () => {
  const { importRecipe } = await import('../src/lib/recipeImport/importRecipe.ts');
  const realFetch = globalThis.fetch;
  globalThis.fetch = () => {
    throw new Error('The page was fetched although it was sent along');
  };
  try {
    const url = 'https://paywalled.example.com/recipes/lemon-pasta';
    const sent = page({ '@type': 'Recipe', name: 'Members-only lemon pasta', recipeIngredient: ['200 g spaghetti'], recipeInstructions: 'Boil.' });
    const result = await importRecipe(url, { pageFromPhone: { html: sent, finalUrl: url } });
    assert.equal(result.draft?.title, 'Members-only lemon pasta');
    assert.equal(result.sourceUrl, 'https://paywalled.example.com/recipes/lemon-pasta');
    // A post too: the server would only get the login page of Instagram
    const post = 'https://www.instagram.com/p/C8abc123/';
    assert.equal((await importRecipe(post, { pageFromPhone: { html: sent, finalUrl: post } })).draft?.title, 'Members-only lemon pasta');
    // The address is still checked: a sent page doesn't open the import to addresses inside a network
    assert.deepEqual(await importRecipe('http://localhost/recipe', { pageFromPhone: { html: sent, finalUrl: 'http://localhost/recipe' } }), { error: 'invalid_url' });
  } finally {
    globalThis.fetch = realFetch;
  }
});

test('nutrition: a page gives its own figures per serving', () => {
  const draft = recipeFromJsonLd(
    page({
      '@type': 'Recipe',
      name: 'Shakshuka',
      recipeIngredient: ['6 eggs'],
      recipeInstructions: ['Cook.'],
      nutrition: { '@type': 'NutritionInformation', calories: '420 kcal', proteinContent: '22 g', carbohydrateContent: '38,5 g' },
    }),
    url,
  );
  assert.deepEqual(draft.nutrition, { kcal: 420, protein: 22, carbs: 38.5, fat: 0 });
});

test('nutrition: a page without calories, or in kJ', async () => {
  const { parseNutrition } = await import('../src/lib/recipeImport/jsonLd.ts');
  assert.equal(parseNutrition({ proteinContent: '22 g' }), null);
  assert.equal(parseNutrition('nice'), null);
  assert.equal(parseNutrition({ calories: '1757 kJ' }).kcal, 420);
  assert.equal(parseNutrition([{ calories: 300 }]).kcal, 300);
});

test('nutrition: the server checks what the app sends and reads the model', async () => {
  const { nutritionBody, answersFrom, valuesOf } = await import('../src/lib/recipeImport/nutrition.ts');
  assert.equal(nutritionBody({ title: 'x', lines: [] }), null);
  assert.equal(nutritionBody({ title: 'x', lines: [{ id: 'a' }] }), null);
  assert.deepEqual(nutritionBody({ title: 'x', lines: [{ id: 'a', line: '6 eggs' }] }).lines, [{ id: 'a', line: '6 eggs' }]);

  assert.deepEqual(valuesOf('egg', 300), { kcal: 429, protein: 37.8, carbs: 2.1, fat: 28.5 });
  assert.equal(valuesOf('unicorn', 100), null);

  const asked = [
    { id: 'a', line: '6 eggs' },
    { id: 'b', line: '100 g feta', grams: 100 },
    { id: 'c', line: 'oil for frying' },
    { id: 'd', line: '1 tbsp harissa' },
  ];
  const answer = JSON.stringify({
    ingredients: [
      { id: 'a', grams: 300, food: 'Egg', en: 'the eggs', de: 'den Eiern' },
      // The app's weight wins over the model's
      { id: 'b', grams: 120, food: 'feta', en: 'the feta', de: 'dem Feta' },
      { id: 'c', grams: null, food: null, en: 'the oil', de: 'dem Öl' },
      { id: 'd', grams: 15, food: 'harissa paste', en: 'the harissa', de: 'der Harissa' },
      { id: 'z', grams: 1, food: 'egg' },
    ],
  });
  const answers = answersFrom('```json\n' + answer + '\n```', asked);
  assert.deepEqual(answers.map((item) => item.id), ['a', 'b', 'c', 'd']);
  assert.equal(answers[0].values.kcal, 429);
  assert.deepEqual(answers[0].name, { en: 'the eggs', de: 'den Eiern' });
  assert.equal(answers[1].values.kcal, 265);
  assert.equal(answers[2].values, null);
  // Not in the table: left out rather than guessed
  assert.equal(answers[3].values, null);
  assert.deepEqual(answersFrom('not json', asked), []);
});

test('nutrition: adding up, per serving, and what most of it comes from', async () => {
  const { shownNutrition, linesToAsk, withLines, lineStamp, pageStamp, mostlyFrom, roundedValues, canEstimate } = await import(
    '../src/lib/nutrition/nutrition.ts'
  );
  const ingredients = [
    { id: 'eggs', amount: 6, unit: '', name: 'eggs' },
    { id: 'feta', amount: 100, unit: 'g', name: 'feta' },
    { id: 'oil', amount: 2, unit: 'tbsp', name: 'olive oil' },
    { id: 'salt', amount: null, unit: '', name: 'salt' },
  ];
  const v = (kcal) => ({ kcal, protein: 1, carbs: 1, fat: 1 });
  const entry = (ingredient, values) => ({ stamp: lineStamp(ingredient), values });
  const recipe = {
    servings: 4,
    ingredients,
    nutrition: {
      ingredients: {
        eggs: entry(ingredients[0], v(429)),
        feta: entry(ingredients[1], v(264)),
        oil: entry(ingredients[2], v(239)),
        salt: entry(ingredients[3], v(0)),
      },
    },
  };
  assert.equal(canEstimate(recipe), true);
  assert.equal(canEstimate({ ingredients: [ingredients[3]] }), false);
  assert.deepEqual(linesToAsk(recipe), []);
  const shown = shownNutrition(recipe);
  assert.equal(shown.source, 'estimate');
  assert.equal(shown.total.kcal, 932);
  assert.equal(shown.perServing.kcal, 233);
  assert.deepEqual(shown.mostlyFrom, ['eggs', 'feta']);
  assert.deepEqual(shown.leftOut, []);
  assert.deepEqual(roundedValues({ kcal: 1243.4, protein: 15.6, carbs: 0.4, fat: 20.5 }), { kcal: 1240, protein: 16, carbs: 0, fat: 21 });

  // A changed line is asked again, and until then nothing is shown
  const edited = { ...recipe, ingredients: [{ ...ingredients[0], amount: 4 }, ...ingredients.slice(1)] };
  assert.deepEqual(linesToAsk(edited).map((item) => item.id), ['eggs']);
  assert.equal(shownNutrition(edited), null);
  const merged = { ...edited, nutrition: withLines(edited, { eggs: entry(edited.ingredients[0], v(286)) }) };
  assert.equal(shownNutrition(merged).total.kcal, 789);

  // A line that can't be weighed is left out and named
  const frying = { ...recipe, nutrition: withLines(recipe, { oil: entry(ingredients[2], null) }) };
  assert.deepEqual(shownNutrition(frying).leftOut, ['oil']);
  // One without an amount ("salt, to taste") isn't named
  const toTaste = { ...recipe, nutrition: withLines(recipe, { salt: entry(ingredients[3], null) }) };
  assert.deepEqual(shownNutrition(toTaste).leftOut, []);

  // Without servings, only the whole recipe
  assert.equal(shownNutrition({ ...recipe, servings: null }).perServing, null);

  // A page's figures while the recipe is as imported; an estimate is asked for once it changes
  const fromPage = { ...recipe, nutrition: { page: { stamp: pageStamp(recipe), perServing: v(420) }, ingredients: {} } };
  assert.deepEqual(shownNutrition(fromPage), { source: 'page', perServing: v(420) });
  assert.equal(shownNutrition({ ...fromPage, servings: 2 }), null);

  // One clear source, two together, or none when it's spread out
  assert.deepEqual(mostlyFrom(ingredients, { eggs: v(600), feta: v(100), oil: v(100), salt: v(0) }, 800), ['eggs']);
  assert.deepEqual(mostlyFrom(ingredients, { eggs: v(100), feta: v(100), oil: v(100), salt: v(100) }, 400), []);
  // An ingredient listed twice counts as one
  const twice = [...ingredients, { id: 'eggs2', amount: 2, unit: '', name: 'Eggs' }];
  assert.deepEqual(mostlyFrom(twice, { eggs: v(200), feta: v(150), oil: v(150), salt: v(0), eggs2: v(150) }, 650), ['eggs']);
});

test('a time written out for the lists, one and many, in both languages', async () => {
  const { formatMinutesLong } = await import('../src/lib/writtenTime.ts');
  const { translations } = await import('../src/i18n/translations.ts');
  const said = (minutes, language) =>
    formatMinutesLong(minutes, (key, options = {}) =>
      key.split('.').reduce((node, part) => node[part], translations[language]).replace(/%\{(\w+)\}/g, (_, name) => String(options[name])),
    );
  assert.deepEqual([1, 35, 60, 61, 65, 120, 165].map((minutes) => said(minutes, 'en')), [
    '1 minute', '35 minutes', '1 hour', '1 hour 1 minute', '1 hour 5 minutes', '2 hours', '2 hours 45 minutes',
  ]);
  assert.deepEqual([1, 60, 65, 150].map((minutes) => said(minutes, 'de')), ['1 Minute', '1 Stunde', '1 Stunde 5 Minuten', '2 Stunden 30 Minuten']);
});

test('nutrition: the sentence under the ingredients', async () => {
  const { nutritionSentence } = await import('../src/lib/nutrition/sentence.ts');
  const { shownNutrition, lineStamp, pageStamp } = await import('../src/lib/nutrition/nutrition.ts');
  const { translations } = await import('../src/i18n/translations.ts');
  const translator = (language) => (key, options = {}) =>
    key.split('.').reduce((node, part) => node[part], translations[language]).replace(/%\{(\w+)\}/g, (_, name) => String(options[name]));
  const format = (language) => (value) => value.toLocaleString(language === 'de' ? 'de-DE' : 'en-US');
  const said = (recipe, language = 'en') => nutritionSentence(shownNutrition(recipe), recipe, language, translator(language), format(language));
  // Spaces as plain ones, for reading; the app keeps a number on the line of its unit
  const sentence = (recipe, language) => said(recipe, language).sentence.replace(/\u00a0/g, ' ');

  const ingredients = [
    { id: 'eggs', amount: 4, unit: '', name: 'eggs' },
    { id: 'feta', amount: 150, unit: 'g', name: 'feta' },
    { id: 'tomatoes', amount: 2, unit: 'can', name: 'chopped tomatoes' },
    { id: 'salt', amount: null, unit: '', name: 'salt, to taste' },
  ];
  const v = (kcal, protein, carbs, fat) => ({ kcal, protein, carbs, fat });
  const entry = (index, values, name) => ({ stamp: lineStamp(ingredients[index]), values, ...(name ? { name } : {}) });
  const recipe = {
    servings: 4,
    ingredients,
    sourceNote: null,
    sourceUrl: null,
    nutrition: {
      ingredients: {
        eggs: entry(0, v(572, 50, 3, 38), { en: 'the eggs', de: 'den Eiern' }),
        feta: entry(1, v(396, 21, 6, 32), { en: 'the feta', de: 'dem Feta' }),
        tomatoes: entry(2, v(256, 13, 59, 2)),
        salt: entry(3, null),
      },
    },
  };
  assert.equal(
    sentence(recipe),
    'Per serving about 306 kcal, with 21 g protein, 17 g carbs and 18 g fat. Most of it comes from the eggs and the feta. Estimated from the ingredients.',
  );
  assert.equal(
    sentence(recipe, 'de'),
    'Pro Portion etwa 306 kcal, mit 21 g Eiweiß, 17 g Kohlenhydraten und 18 g Fett. Das meiste davon steckt in den Eiern und dem Feta. Aus den Zutaten geschätzt.',
  );

  // A line with an amount that couldn't be weighed is named, without its note
  const vanilla = { id: 'vanilla', amount: 1, unit: '', name: 'vanilla pod, split' };
  const withVanilla = {
    ...recipe,
    ingredients: [...ingredients, vanilla],
    nutrition: { ingredients: { ...recipe.nutrition.ingredients, vanilla: { stamp: lineStamp(vanilla), values: null } } },
  };
  assert.match(sentence(withVanilla), /Estimated from the ingredients \(vanilla pod not counted\)\.$/);

  // Without names in the language, no "most of it"; without servings, the whole recipe
  assert.doesNotMatch(sentence({ ...recipe, servings: null }, 'en'), /Per serving/);
  const unnamed = { ...recipe, nutrition: { ingredients: { ...recipe.nutrition.ingredients, feta: entry(1, v(396, 21, 6, 32)) } } };
  assert.doesNotMatch(sentence(unnamed), /Most of it/);
  assert.match(sentence({ ...recipe, servings: null }), /^The whole recipe has about 1,220 kcal/);

  // A page's own figures, no "about", and where they are from
  const fromPage = {
    ...recipe,
    sourceUrl: 'https://www.example.com/shakshuka',
    sourceNote: 'www.example.com',
    nutrition: { page: { stamp: pageStamp(recipe), perServing: v(268, 14, 14, 17) }, ingredients: {} },
  };
  assert.equal(sentence(fromPage), 'Per serving 268 kcal, with 14 g protein, 14 g carbs and 17 g fat.');
  assert.equal(said(fromPage).from, 'From example.com');
  assert.equal(said({ ...fromPage, sourceUrl: null, sourceNote: null }).from, "From the recipe's website");
  assert.equal(said(recipe).from, null);
});

const { blockedResponse } = await import('../src/lib/recipeImport/page.ts');
const { phonePage, sentPage } = await import('../src/lib/recipeImport/importRecipe.ts');
const { trimPage } = await import('../src/lib/recipeImport/trimPage.ts');

test('a site that turns away apps is blocked, not unreachable', () => {
  const answer = (status, headers = {}) => ({ status, headers: new Headers(headers) });
  assert.equal(blockedResponse(answer(403, { server: 'DataDome', 'x-datadome': 'protected' })), true);
  assert.equal(blockedResponse(answer(403)), true);
  assert.equal(blockedResponse(answer(200, { 'cf-mitigated': 'challenge' })), true);
  assert.equal(blockedResponse(answer(404)), false);
  assert.equal(blockedResponse(answer(500)), false);
  assert.equal(blockedResponse(answer(200, { server: 'nginx' })), false);
});

test('the page the phone sent is taken only for the same site', () => {
  const link = new URL('https://cooking.nytimes.com/recipes/1-pasta');
  const html = '<html></html>';
  assert.deepEqual(phonePage({ html, finalUrl: 'https://cooking.nytimes.com/recipes/1-pasta?x=1' }, link), { html, finalUrl: 'https://cooking.nytimes.com/recipes/1-pasta?x=1' });
  assert.equal(phonePage({ html, finalUrl: 'https://www.cooking.nytimes.com/r' }, link)?.html, html);
  assert.equal(phonePage({ html, finalUrl: 'https://example.com/r' }, link), null);
  assert.equal(phonePage({ html, finalUrl: 'http://localhost/r' }, new URL('http://localhost/r')), null);
  assert.equal(phonePage({ html: '', finalUrl: link.toString() }, link), null);
  assert.equal(phonePage({ html: 'x'.repeat(2 * 1024 * 1024 + 1), finalUrl: link.toString() }, link), null);
  assert.equal(sentPage(null), null);
  assert.equal(sentPage({ html: 1, finalUrl: 'x' }), null);
  assert.deepEqual(sentPage({ html: 'a', finalUrl: 'b' }), { html: 'a', finalUrl: 'b' });
});

test('the phone keeps the recipe data and text, not styles and scripts', () => {
  const data = `<script type="application/ld+json">${JSON.stringify({ '@type': 'Recipe', name: 'Pasta', recipeIngredient: ['200 g pasta'], recipeInstructions: 'Boil.' })}</script>`;
  const trimmed = trimPage(`<html><head><style>p{}</style><script>var a=1</script>${data}<!-- x --></head><body><svg><path/></svg><p>Boil.</p><script src="a.js"></script></body></html>`);
  assert.equal(trimmed, `<html><head>${data}</head><body><p>Boil.</p></body></html>`);
  assert.equal(recipeFromJsonLd(trimmed, url)?.title, 'Pasta');
});

const { isChallenge } = await import('../src/lib/recipeImport/browserPage.ts');

test('a bot blocker’s challenge is told from the page', () => {
  assert.equal(isChallenge(`<html><body><p id="cmsg">Please enable JS and disable any ad blocker</p><script data-cfasync="false">var dd={'rt':'i','cid':'x','host':'geo.captcha-delivery.com'}</script></body></html>`), true);
  assert.equal(isChallenge('<html><head><title>Just a moment...</title></head></html>'), true);
  assert.equal(isChallenge('<html><head><script type="application/ld+json">{"@type":"Recipe"}</script></head><body>Pasta</body></html>'), false);
});

const { hardBlocked } = await import('../src/lib/recipeImport/browserPage.ts');

test('a bot blocker that blocks for good is told from one that checks', () => {
  // NYT Cooking's answer, December 2026
  assert.equal(hardBlocked(`<html><body><p id="cmsg">Please enable JS and disable any ad blocker</p><script data-cfasync="false">var dd={'rt':'c','cid':'x','hsh':'y','t':'bv','qp':'','s':62434,'host':'geo.captcha-delivery.com'}</script></body></html>`), true);
  assert.equal(hardBlocked(`<script>var dd={'rt':'c','t':'fe','host':'geo.captcha-delivery.com'}</script>`), false);
  assert.equal(hardBlocked('<title>Attention Required! | Cloudflare</title><h1>Sorry, you have been blocked</h1>'), true);
  assert.equal(hardBlocked('<html><head><title>Just a moment...</title></head></html>'), false);
  assert.equal(hardBlocked('<p>Our blog: "t": "bv" is a TV channel</p>'), false);
});

const { recipeFound } = await import('../src/lib/recipeImport/browserPage.ts');

test('a recipe is found on an open page by its data, or by an ingredients list', () => {
  assert.equal(recipeFound('<script type="application/ld+json">{"@context":"https://schema.org","@type":"Recipe","name":"Pasta"}</script>'), true);
  assert.equal(recipeFound('<script type="application/ld+json">{"@graph":[{"@type":["Recipe","Thing"]}]}</script>'), true);
  assert.equal(recipeFound('<script type="application/ld+json">{"@type":"WebPage"}</script><p>Log in to keep reading</p>'), false);
  assert.equal(recipeFound('<h2><span>Ingredients</span></h2><ul><li>1 lemon</li><li>pasta</li><li>oil</li></ul>'), true);
  assert.equal(recipeFound('<h3>Zutaten</h3><ul><li>1 Zitrone</li><li>Nudeln</li></ul>'), false);
  assert.equal(recipeFound('<p>Ingredients</p><li>a</li><li>b</li><li>c</li>'), false);
  assert.equal(recipeFound('<script>var dd={"host":"geo.captcha-delivery.com"}</script>'), false);
});

test('pinches, sizes of cans and translated lines', async () => {
  const { nameFromTranslatedLine, pinchOf, splitPackedSize, withWrittenSize } = await import('../src/lib/ingredientText.ts');
  assert.equal(pinchOf('Pinch of sugar'), 'sugar');
  assert.equal(pinchOf('Eine Prise Zucker'), 'Zucker');
  assert.equal(pinchOf('Pinch'), null);
  assert.equal(pinchOf('Salt'), null);

  const tomatoes = { unit: 'can', name: '(28 oz) chopped tomatoes' };
  assert.deepEqual(splitPackedSize('28-ounce can chopped tomatoes'), tomatoes);
  assert.deepEqual(splitPackedSize('(28 oz.) can of chopped tomatoes'), tomatoes);
  assert.deepEqual(splitPackedSize('800-g-Dose Tomaten'), { unit: 'can', name: '(800 g) Tomaten' });
  assert.equal(splitPackedSize('g Tomaten aus der Dose'), null);
  assert.equal(splitPackedSize('28-ounce jar tomatoes'), null);
  assert.equal(splitPackedSize('1-inch piece ginger'), null);

  assert.equal(withWrittenSize('(28 oz) chopped tomatoes', '(800 g) gehackte Tomaten'), '(28 oz) gehackte Tomaten');
  assert.equal(withWrittenSize('chopped tomatoes', '(800 g) gehackte Tomaten'), '(800 g) gehackte Tomaten');
  assert.equal(convertNameUnits('(28 oz) gehackte Tomaten', 'metric', 'de'), '(800 g) gehackte Tomaten');

  // The grocery list keeps the size, as it says which can to buy
  const { shortIngredientName } = await import('../src/lib/ingredientName.ts');
  assert.equal(shortIngredientName('(28 oz) chopped tomatoes (with juice), drained'), '(28 oz) chopped tomatoes');
  assert.equal(shortIngredientName('(1-inch) piece ginger, peeled'), 'piece ginger');

  const name = (item, line, read) => nameFromTranslatedLine(item, line, read, 'de');
  const can = { amount: 1, unit: 'can', name: '(28 oz) chopped tomatoes' };
  assert.equal(name(can, '1 Dose (800 g) gehackte Tomaten', { ...can, name: '(800 g) gehackte Tomaten' }), '(28 oz) gehackte Tomaten');
  const garlic = { amount: 2, unit: '', name: 'garlic bulbs' };
  assert.equal(name(garlic, '2 Zehen Knoblauch', { amount: 2, unit: 'clove', name: 'Knoblauch' }), 'Zehen Knoblauch');
  const splash = { amount: null, unit: '', name: 'splash of oil' };
  assert.equal(name(splash, '1 Schuss Öl', { amount: 1, unit: '', name: 'Schuss Öl' }), '1 Schuss Öl');
  assert.equal(name(splash, '', { amount: null, unit: '', name: '' }), 'splash of oil');
});

test('the link field tells a link from a recipe text', async () => {
  const { linkOrText } = await import('../src/lib/copiedLinkRules.ts');
  assert.deepEqual(linkOrText('   '), { kind: 'empty' });
  assert.deepEqual(linkOrText('https://www.chefkoch.de/rezepte/1234/pasta.html'), { kind: 'link', url: 'https://www.chefkoch.de/rezepte/1234/pasta.html' });
  // A caption around the link, as TikTok copies it, is still the link
  assert.deepEqual(linkOrText('Look at this! https://vm.tiktok.com/ZGabc123/ #pasta #dinner'), { kind: 'link', url: 'https://vm.tiktok.com/ZGabc123/' });
  // Typed without its scheme
  assert.deepEqual(linkOrText('chefkoch.de/rezepte/1234'), { kind: 'link', url: 'chefkoch.de/rezepte/1234' });
  assert.deepEqual(linkOrText('www.example.com'), { kind: 'link', url: 'www.example.com' });
  // A recipe's text, with or without a link to where it's from
  const recipe = "Mum's lentil soup (serves 4)\n\n250 g brown lentils\n1 onion, 2 carrots, diced\n1 l vegetable stock\n\nSoften the onion in a little oil. Add the carrots and lentils, pour in the stock and simmer for 30 minutes.";
  assert.equal(linkOrText(recipe).kind, 'text');
  assert.equal(linkOrText(`${recipe}\n\nFrom https://www.example.com/lentil-soup`).kind, 'text');
  // One word is a link, also while it is being typed, so the field doesn't flip to text and back
  for (const typed of ['h', 'https:', 'https://www.', 'chefkoch', 'chefkoch.d', 'lasagne']) assert.equal(linkOrText(typed).kind, 'link');
  assert.equal(linkOrText('You have to try this, so good!!').kind, 'text');
  // The same link twice (a share with it in its text and as its URL) is still the link
  assert.deepEqual(linkOrText('Pasta e fagioli https://www.example.com/pasta\nhttps://www.example.com/pasta'), { kind: 'link', url: 'https://www.example.com/pasta' });
  // Two links are a message about them, read as text
  assert.equal(linkOrText('https://a.example.com/x and https://b.example.com/y').kind, 'text');
});

test('the text import takes only a text of a recipe’s length', async () => {
  const { textFromBody } = await import('../src/lib/recipeImport/pastedText.ts');
  assert.equal(textFromBody({ text: '  2 eggs\nBoil them.  ' }), '2 eggs\nBoil them.');
  assert.equal(textFromBody({ text: '   ' }), null);
  assert.equal(textFromBody({ text: 42 }), null);
  assert.equal(textFromBody(null), null);
  assert.equal(textFromBody({ text: 'x'.repeat(30_001) }), null);
});

const { pagesFromChosen, toPages } = await import('../src/lib/pageFileRules.ts');

test('files for the photo page', () => {
  const photo = { name: 'page.jpg', type: 'image/jpeg', size: 2_000_000 };
  const pdf = { name: 'Pancakes.pdf', type: 'application/pdf', size: 500_000 };
  assert.deepEqual(pagesFromChosen([photo, pdf], 4), { kept: [{ index: 0, pdf: false }, { index: 1, pdf: true }], tooBig: null });
  assert.deepEqual(pagesFromChosen([{ ...pdf, size: 11 * 1024 * 1024 }, photo], 4), { kept: [{ index: 1, pdf: false }], tooBig: 'one' }, 'a PDF over 10 MB');
  const six = { ...pdf, size: 6 * 1024 * 1024 };
  assert.deepEqual(pagesFromChosen([six, six], 4), { kept: [{ index: 0, pdf: true }], tooBig: 'together' }, 'PDFs over 10 MB together');
  assert.deepEqual(pagesFromChosen([six], 4, 6 * 1024 * 1024), { kept: [], tooBig: 'together' }, 'with the PDFs already on the page');
  assert.deepEqual(pagesFromChosen([{ name: 'notes.docx', type: 'application/msword' }, photo], 4).kept, [{ index: 1, pdf: false }], 'neither a photo nor a PDF');
  assert.deepEqual(pagesFromChosen([{ name: 'Scan.PDF', type: '' }], 4).kept, [{ index: 0, pdf: true }], 'a PDF known by its name');
  assert.equal(pagesFromChosen([photo, photo, pdf], 2).kept.length, 2, 'no more than fit');
  assert.deepEqual(toPages([{ ...pdf, uri: 'file:///a.pdf' }], 4, 0, (file) => file.uri).pages, [{ uri: 'file:///a.pdf', pdf: { name: 'Pancakes.pdf', size: 500_000 } }]);
});

const { addTag, maxQuestions, openRecipes, questionKeys, questionsFor, tidyChanges, tidyRecipe, tidyRecipes, withChanges } = await import('../src/lib/tagTidy.ts');
const { tidyAnswers, tidyBody } = await import('../src/lib/recipeImport/tidyTags.ts');

const tidied = (id, tags, extra = {}) => ({ id, title: id, tags, ingredients: [], description: 'a note', notes: 'private', steps: [{ id: 's', text: 'Stir.' }], language: 'en', translations: {}, createdAt: `2026-01-0${id.length}`, updatedAt: `2026-12-0${id.length}T10:00:00.000Z`, ...extra });
function germanRecipe(id, tags, english) {
  const recipe = tidied(id, tags, { language: 'de' });
  return { ...recipe, translations: { en: { card: { stamp: cardStamp(recipe), title: id, tags: english, ingredients: {} } } } };
}

test('tidying tags: what is sent, and what the server takes', () => {
  const recipe = tidied('a', ['quick'], { ingredients: [{ id: '1', amount: 1, unit: '', name: 'onion' }] });
  assert.deepEqual(tidyRecipe(recipe, 'en'), { title: 'a', tags: ['quick'], ingredients: ['onion'] }, 'no notes, steps or description');
  const waiting = tidied('bb', ['schnell'], { language: 'de' });
  assert.deepEqual(tidyRecipes([recipe, waiting, germanRecipe('ccc', ['schnell'], ['quick'])], 'en').map((each) => each.id), ['ccc', 'a'], 'newest first, none still waiting for its translation');

  const recipes = [{ title: 'a', tags: ['quick'], ingredients: ['onion'] }];
  assert.deepEqual(tidyBody({ language: 'en', recipes }), { language: 'en', recipes, keep: [] });
  assert.equal(tidyBody({ language: 'fr', recipes }), null);
  assert.equal(tidyBody({ language: 'en', recipes: [] }), null);
  assert.equal(tidyBody({ language: 'en', recipes: [{ title: 'a', tags: [1], ingredients: [] }] }), null);
  assert.equal(tidyBody({ language: 'en', recipes, keep: 'dinner' }), null);
  assert.equal(tidyBody(undefined), null);
});

test('tidying tags: only suggestions that fit the recipes are taken from the model', () => {
  const recipes = [['dinner', 'veggie'], ['dinner'], ['vegetarian'], []].map((tags, index) => ({ title: `r${index}`, tags, ingredients: [] }));
  const answer = {
    remove: [{ tag: 'Dinner', why: ' It fits all. ' }, { tag: 'nowhere', why: '' }, { tag: 'dinner' }],
    merge: [{ from: 'veggie', to: 'vegetarian' }, { from: 'vegetarian', to: 'veggie' }, { from: 'dinner', to: 'vegetarian' }, { from: 'veggie', to: 'plant' }],
    add: [
      { tag: 'vegetarian', other: 'vegetarisch', why: 'No meat.', recipes: [2, 3, 4, 99, 'x', 2] },
      { tag: 'dinner', recipes: [3] },
      { tag: 'one pot', recipes: [1, 2] },
      { tag: 'a, b', recipes: [1, 2, 3] },
      { tag: '#Soup', recipes: ['1', 2, 3] },
    ],
  };
  assert.deepEqual(tidyAnswers('```json\n' + JSON.stringify(answer) + '\n```', recipes), [
    { kind: 'remove', tag: 'dinner', why: 'It fits all.' },
    { kind: 'merge', from: 'veggie', to: 'vegetarian' },
    { kind: 'add', tag: 'vegetarian', other: 'vegetarisch', why: 'No meat.', recipes: [1, 3] },
    { kind: 'add', tag: 'soup', other: 'soup', why: '', recipes: [0, 1, 2] },
  ]);
  assert.deepEqual(tidyAnswers('{}', recipes), []);
  assert.equal(tidyAnswers('Sorry', recipes), null);
  assert.equal(tidyAnswers('[]', recipes), null);
});

test('tidying tags: the round’s questions, and what a yes writes', () => {
  const recipes = [tidied('a', ['dinner', 'veggie']), tidied('bb', ['dinner']), tidied('ccc', ['vegetarian'])];
  const remove = { kind: 'remove', tag: 'dinner', why: '' };
  const merge = { kind: 'merge', from: 'veggie', to: 'vegetarian' };
  const add = { kind: 'add', tag: 'vegetarian', other: 'vegetarisch', why: '', recipes: [1] };
  assert.deepEqual(questionsFor([merge, remove, add], recipes, 'en', new Set()).map((each) => each.kind), ['remove', 'merge', 'add'], 'what changes the most first');
  assert.deepEqual(questionsFor([merge, remove, add], recipes, 'en', new Set(['remove:dinner', 'add:vegetarian:bb', ...questionKeys({ ...merge, from: 'vegetarian', to: 'veggie' })])), [], 'a no is remembered, a merge either way round');
  const fresh = { kind: 'add', tag: 'one pot', other: 'ein topf', why: '', recipes: [0, 1, 2] };
  assert.equal(questionsFor([fresh], recipes, 'en', new Set()).length, 1);
  assert.equal(questionsFor([fresh], recipes, 'en', new Set(['add:one pot:a'])).length, 0, 'a new tag needs three recipes');
  const many = Array.from({ length: 14 }, (_, index) => tidied('x', [`tag ${index}`], { id: String(index) }));
  assert.equal(questionsFor(many.map((each) => ({ kind: 'remove', tag: each.tags[0], why: '' })), many, 'en', new Set()).length, maxQuestions);

  assert.deepEqual(tidyChanges(remove, recipes, 'en').map((change) => [change.id, change.tags]), [['a', ['veggie']], ['bb', []]]);
  const question = { ...add, recipes: ['a', 'bb'] };
  assert.deepEqual(tidyChanges(question, recipes, 'en', new Set(['a'])).map((change) => [change.id, change.tags]), [['bb', ['dinner', 'vegetarian']]], 'not the one left out');
  // The next question is worked out from the recipes as they will be, before anything is stored
  const ahead = withChanges(recipes, tidyChanges(remove, recipes, 'en'));
  assert.equal(openRecipes(remove, ahead, 'en').length, 0, 'the tag is off');
  assert.ok(openRecipes(remove, recipes, 'en').length > 0, 'the recipes before it are untouched');
  const [joined] = tidyChanges(merge, [germanRecipe('dddd', ['vegi'], ['veggie']), germanRecipe('eeeee', ['vegetarisch'], ['vegetarian'])], 'en');
  assert.deepEqual([joined.tags, joined.translations.en.card.tags], [['vegetarisch'], ['vegetarian']], 'a German recipe gets the German word');
  assert.deepEqual(openRecipes(merge, recipes.slice(0, 2), 'en'), [], 'nothing to join once the other tag is gone');
  assert.deepEqual(openRecipes(question, [tidied('a', ['vegetarian'])], 'en'), [], 'settled meanwhile');
});

test('tidying tags: a tag is added in the language each recipe is written in, and its translation stays', () => {
  const german = germanRecipe('dddd', ['suppe'], ['soup']);
  const other = germanRecipe('eeeee', ['vegetarisch'], ['vegetarian']);
  const english = tidied('a', ['quick']);
  const [first, second] = addTag([german, english], [german, other, english], 'en', 'vegetarian', 'veggie-de');
  assert.deepEqual(first.tags, ['suppe', 'vegetarisch'], 'the word the recipes already use for it');
  const after = { ...german, tags: first.tags, translations: first.translations };
  assert.deepEqual(shownIn(after, 'en').tags, ['soup', 'vegetarian']);
  assert.deepEqual(second.tags, ['quick', 'vegetarian']);
  assert.deepEqual(addTag([german], [german], 'en', 'one pot', 'Ein Topf')[0].tags, ['suppe', 'ein topf'], 'the model’s word otherwise');
  assert.deepEqual(revertTagChanges([after], [{ ...first, before: { tags: german.tags, translations: german.translations } }])[0].tags, ['suppe']);
});

test('texts in the app', async () => {
  const { translate } = await import('../src/i18n/translate.ts');
  const de = { tags: { many: '%{count} Rezepte', merge: '„%{tag}“ gibt es %{count}-mal' } };
  const en = { tags: { many: '%{count} recipes', only: 'Only here' } };
  assert.equal(translate([de, en], 'tags.many', { count: 0 }), '0 Rezepte');
  assert.equal(translate([de, en], 'tags.merge', { tag: '$& $1', count: 2 }), '„$& $1“ gibt es 2-mal');
  assert.equal(translate([de, en], 'tags.only'), 'Only here');
  assert.equal(translate([de, en], 'tags.none'), '[missing "tags.none" translation]');
  assert.equal(translate([de, en], 'tags'), '[missing "tags" translation]');
});

test('diet hints: one reason, a substitute that fits everything set, and nothing where nothing is known', async () => {
  const { dietHint, dietHints, dietStamp, dietToAsk, withDiet, addDislikes, preferencesFrom, preferencesLine } = await import('../src/lib/diet/diet.ts');
  const { translations } = await import('../src/i18n/translations.ts');
  const translator = (language) => (key, options = {}) =>
    key.split('.').reduce((at, part) => at[part], translations[language]).replace(/%\{(\w+)\}/g, (_, name) => options[name]);
  const set = (change) => ({ diet: 'everything', without: [], dislikes: [], ...change });
  const ingredients = ['butter', 'milk', 'chicken stock', 'white wine', 'almonds', 'salmon', 'carrots', 'honey'].map((name, index) => ({ id: `${index}`, amount: 1, unit: '', name }));
  const [butter, milk, stock, wine, almonds, salmon, carrots, honey] = [
    { contains: ['dairy'], instead: [{ en: 'margarine', de: 'Margarine', contains: [] }] },
    { contains: ['dairy'], instead: [{ en: 'almond milk', de: 'Mandelmilch', contains: ['nuts'] }, { en: 'oat milk', de: 'Hafermilch', contains: ['gluten'] }] },
    { contains: ['meat'], instead: [{ en: 'vegetable stock', de: 'Gemüsebrühe', contains: [] }] },
    { contains: [], maybe: ['animal'] },
    { contains: ['nuts'], fine: true },
    { contains: ['fish'] },
    { contains: [] },
    { contains: ['animal'] },
  ].map((entry, index) => ({ ...entry, stamp: dietStamp(ingredients[index]) }));
  const diet = Object.fromEntries([butter, milk, stock, wine, almonds, salmon, carrots, honey].map((entry, index) => [`${index}`, entry]));
  const said = (change, language = 'en') => Object.values(dietHints({ ingredients }, diet, set(change), language, translator(language)));

  assert.deepEqual(said({}), []);
  assert.deepEqual(said({ dislikes: ['butter'] }), []);
  assert.deepEqual(said({ diet: 'vegetarian' }), ['(not vegetarian, try vegetable stock)', '(not vegetarian)']);
  assert.deepEqual(said({ diet: 'pescetarian' }), ['(not meat-free, try vegetable stock)']);
  assert.deepEqual(said({ diet: 'vegan', without: ['nuts'] }), [
    '(not vegan, try margarine)', '(not vegan, try oat milk)', '(not vegan, try vegetable stock)', '(may not be vegan, check the label)',
    '(not nut-free, fine without)', '(not vegan)', '(not vegan)',
  ]);
  assert.deepEqual(said({ without: ['dairy'] }, 'de'), ['(nicht ohne Milchprodukte, probier Margarine)', '(nicht ohne Milchprodukte, probier Mandelmilch)']);

  // Nothing that fits both: only the reason. What is always left out is named before the diet
  assert.deepEqual(dietHint(milk, set({ diet: 'vegan', without: ['gluten', 'dairy', 'nuts'] })), { reason: 'dairy', sure: true, instead: null, fine: false });
  // Never something they don't like
  assert.equal(dietHint(milk, set({ diet: 'vegan', dislikes: ['Almond'] })).instead.en, 'oat milk');

  // Renamed, its answer no longer counts; another amount changes nothing
  const renamed = ingredients.map((each) => (each.id === '0' ? { ...each, name: 'vegan butter' } : { ...each, amount: 9 }));
  assert.deepEqual(dietToAsk(renamed, diet).map((each) => each.id), ['0']);
  assert.equal(dietHints({ ingredients: renamed }, diet, set({ diet: 'vegan' }), 'en', translator('en'))['0'], undefined);
  const kept = withDiet({ ingredients: renamed, nutrition: { page: { stamp: 'x', perServing: {} }, ingredients: {}, diet } }, {});
  assert.equal(kept.diet['0'], undefined);
  assert.equal(kept.page.stamp, 'x');

  assert.deepEqual(addDislikes(['Celeriac'], ' celeriac, mushrooms ,, '), ['Celeriac', 'mushrooms']);
  assert.deepEqual(preferencesFrom({ diet: 'keto', without: ['soy', 'air', 'gluten'], dislikes: [1, 'x'] }), { diet: 'everything', without: ['gluten', 'soy'], dislikes: ['x'] });
  assert.deepEqual(preferencesFrom(null), set({}));
  assert.equal(preferencesLine(set({}), translator('en')), null);
  assert.equal(preferencesLine(set({ diet: 'vegan', without: ['nuts'] }), translator('en')), 'Vegan, always without nuts');
  assert.equal(preferencesLine(set({ without: ['gluten', 'nuts', 'soy'] }), translator('de')), 'Immer ohne Gluten, Nüsse und Soja');
  assert.equal(preferencesLine(set({ dislikes: ['olives'] }), translator('en')), "You don't like olives");
  assert.equal(preferencesLine(set({ dislikes: ['a', 'b', 'c', 'd'] }), translator('en')), "You don't like a, b, c …");
});

test('diet hints: the server checks what the app sends and reads the model', async () => {
  const { dietAnswersFrom } = await import('../src/lib/recipeImport/diet.ts');
  const { nutritionBody } = await import('../src/lib/recipeImport/nutrition.ts');
  const { withLines, lineStamp } = await import('../src/lib/nutrition/nutrition.ts');
  assert.deepEqual(nutritionBody({ title: 'x', lines: [], diet: [{ id: 'a', name: 'butter' }] }), { title: 'x', lines: [], diet: [{ id: 'a', name: 'butter' }] });
  assert.equal(nutritionBody({ title: 'x', lines: [], diet: [{ id: 'a' }] }), null);
  assert.equal(nutritionBody({ title: 'x', lines: [], diet: [] }), null);

  const answer = JSON.stringify({
    ingredients: [
      { id: 'a', contains: ['dairy', 'magic'], maybe: ['dairy', 'soy'], instead: [{ en: 'margarine', de: 'Margarine', contains: [] }, { en: 'ghee', de: 'Ghee' }, { en: 'x' }], fine: false },
      { id: 'b', contains: [], maybe: [], instead: [{ en: 'nothing', de: 'nichts', contains: [] }], fine: true },
      { id: 'c', maybe: [] },
      { id: 'other', contains: ['meat'] },
    ],
  });
  const asked = ['a', 'b', 'c', 'd'].map((id) => ({ id, name: id }));
  assert.deepEqual(dietAnswersFrom(answer, asked), [
    { id: 'a', contains: ['dairy'], maybe: ['soy'], instead: [{ en: 'margarine', de: 'Margarine', contains: [] }] },
    { id: 'b', contains: [] },
  ]);
  assert.deepEqual(dietAnswersFrom('no', asked), []);

  // Working out calories again keeps what is known of the ingredients
  const egg = { id: 'a', amount: 2, unit: '', name: 'eggs' };
  const diet = { a: { stamp: 's', contains: ['eggs'] } };
  assert.deepEqual(withLines({ ingredients: [egg], nutrition: { ingredients: {}, diet } }, { a: { stamp: lineStamp(egg), values: null } }).diet, diet);
});

test('the amounts in a step follow the servings', async () => {
  const { shownStepText } = await import('../src/lib/stepAmounts.ts');
  const scaledStepText = (text, factor, language) => shownStepText(text, factor, language, 'written');
  const twice = (text, language = 'en') => scaledStepText(text, 2, language);
  const scaled = [
    ['Reserve 2 cups pasta water, then drain the noodles.', 'Reserve 4 cups pasta water, then drain the noodles.'],
    ['Add 1 cup (240 ml) stock.', 'Add 2 cups (480 ml) stock.'],
    ['Stir in 1 1/2 tbsp oil and ½ teaspoon salt.', 'Stir in 3 tbsp oil and 1 teaspoon salt.'],
    ['Add 1-2 tablespoons of water.', 'Add 2-4 tablespoons of water.'],
    ['Add 1 to 2 cups of water.', 'Add 2 to 4 cups of water.'],
    ['Add two cups of water, or half a cup of milk.', 'Add 4 cups of water, or 1 cup of milk.'],
    ['Pour in a cup of water.', 'Pour in 2 cups of water.'],
    ['Whisk the egg into 200g flour.', 'Whisk the egg into 400g flour.'],
    ['Add 1,000 g flour.', 'Add 2,000 g flour.'],
    ['Cook for 2 minutes per side, then add 1 cup stock.', 'Cook for 2 minutes per side, then add 2 cups stock.'],
    ['Add 1 tbsp each of cumin and paprika.', 'Add 2 tbsp each of cumin and paprika.'],
    ['Pour 2 cups water in bowl.', 'Pour 4 cups water in bowl.'],
    ['Boil 2 liters water.', 'Boil 4 liters water.'],
    ['Melt 1 stick (113 g) butter.', 'Melt 2 sticks (225 g) butter.'],
  ];
  for (const [text, wanted] of scaled) assert.equal(twice(text), wanted);
  const german = [
    ['2 Tassen Nudelwasser auffangen.', '4 Tassen Nudelwasser auffangen.'],
    ['Eine Tasse Wasser und 1,5 l Brühe zugeben.', '2 Tassen Wasser und 3 l Brühe zugeben.'],
    ['1 Liter Wasser mit 1 EL Salz aufkochen.', '2 Liter Wasser mit 2 EL Salz aufkochen.'],
    ['2 bis 3 Esslöffel Öl und 1 Prise Salz.', '4 bis 6 Esslöffel Öl und 2 Prisen Salz.'],
  ];
  for (const [text, wanted] of german) assert.equal(twice(text, 'de'), wanted);
  for (const text of [
    'Bake at 180 °C for 20 minutes.',
    'Cut into 2 cm pieces in a 20 cm pan.',
    'Bring a 4 quart pot to the boil.',
    'Open a 400 g can.',
    'Form 50 g balls.',
    'Add the 14-ounce can.',
    'Use 1 tbsp batter per pancake.',
    'For each pancake, pour 1/4 cup into the pan.',
    'Add the flour ½ cup at a time.',
    'The other 2 can be frozen.',
    'Season a 300 g steak for 10 min.',
    'Je 1 EL Teig in die Pfanne geben.',
    'Pro Pfannkuchen 50 ml Teig verwenden.',
    'Fill a cup with water.',
    'Scoop with a 1/4 cup measure.',
    'A quarter of a cup of water.',
  ]) assert.equal(twice(text), text);
  assert.equal(twice('Add 1 can (400 g) tomatoes.'), 'Add 2 cans (400 g) tomatoes.');
  assert.equal(scaledStepText('Add 2 cups water and 2 Esslöffeln oil.', 0.5, 'en'), 'Add 1 cup water and 1 Esslöffel oil.');
  assert.equal(scaledStepText('Add 1 1/2 cup water.', 1, 'en'), 'Add 1 1/2 cup water.');
});

test('a page that has its own steps keeps them when the model splits them', async () => {
  const { withPageSteps } = await import('../src/lib/recipeImport/llm.ts');
  const pageSteps = ['Boil the water. Add the linguine. Drain.', 'Melt the butter. Add the garlic. Drain.'];
  const draft = (steps, stepIngredients) => ({ title: 'Linguine', steps, ...(stepIngredients ? { stepIngredients } : {}) });
  const split = ['Boil the water.', 'Add the linguine.', 'Drain.', 'Melt the butter.', 'Add the garlic.', 'Drain.'];

  // Each step gets the ingredients of its parts, once each
  assert.deepEqual(withPageSteps(draft(split, [[0], [1, 0], [], [2], [3], [1]]), pageSteps), draft(pageSteps, [[0, 1], [2, 3, 1]]));
  // A part that is in none of the steps: the links can't be trusted
  assert.deepEqual(withPageSteps(draft(['Boil it.', ...split.slice(1)], [[0], [1], [], [2], [3], []]), pageSteps), draft(pageSteps));
  assert.deepEqual(withPageSteps(draft(split), pageSteps), draft(pageSteps));
  // One block of text may be divided, and a step that was none may be left out
  const divided = draft(split, [[], [], [], [], [], []]);
  assert.equal(withPageSteps(divided, [pageSteps.join(' ')]), divided);
  const fewer = draft([pageSteps[0]], [[0]]);
  assert.equal(withPageSteps(fewer, pageSteps), fewer);
});

test('an import through the model keeps the steps of the page', async () => {
  const { reviewDraft } = await import('../src/lib/recipeImport/llm.ts');
  const steps = ['Boil the water. Add the pasta.', 'Drain. Serve.'];
  const draft = recipeFromJsonLd(page({ '@type': 'Recipe', name: 'Pasta', recipeIngredient: ['pasta'], recipeInstructions: steps.map((text) => ({ '@type': 'HowToStep', text })) }), url);
  const answer = { title: 'Pasta', ingredients: ['pasta'], steps: ['Boil the water.', 'Add the pasta.', 'Drain.', 'Serve.'], stepIngredients: [[], [1], [], []] };
  const realFetch = globalThis.fetch;
  globalThis.fetch = async () => Response.json({ candidates: [{ finishReason: 'STOP', content: { parts: [{ text: JSON.stringify(answer) }] } }] });
  try {
    const reviewed = await reviewDraft(draft, { apiKey: 'test', model: 'test' });
    assert.deepEqual(reviewed.steps, steps);
    assert.deepEqual(reviewed.stepIngredients, [[0], []]);
  } finally {
    globalThis.fetch = realFetch;
  }
});

test('the amounts in a step are in the unit system chosen', async () => {
  const { shownStepText } = await import('../src/lib/stepAmounts.ts');
  const check = (system, language, pairs, factor = 1) => {
    for (const [text, wanted] of pairs) assert.equal(shownStepText(text, factor, language, system), wanted);
  };
  check('metric', 'en', [
    ['Reserve 2 cups pasta water, then drain.', 'Reserve 475 ml pasta water, then drain.'],
    ['Whisk 1 cup of flour and 2 tbsp oil.', 'Whisk 125 g flour and 2 tbsp oil.'],
    ['Fold in 1 cup all-purpose flour gradually.', 'Fold in 125 g all-purpose flour gradually.'],
    ['Add 1 cup rice milk.', 'Add 235 ml rice milk.'],
    ['Add 1-2 cups water.', 'Add 235–475 ml water.'],
    ['Boil 2 quarts water.', 'Boil 2 l water.'],
    ['Brown 1 pound beef.', 'Brown 455 g beef.'],
    ['Add 1 cup (240 ml) stock.', 'Add 240 ml stock.'],
    ['Add 1 cup/240 ml stock.', 'Add 240 ml stock.'],
    ['Add 1 cup (130 g) flour.', 'Add 130 g flour.'],
    ['Add 450 g (1 lb) beef.', 'Add 450 g beef.'],
    ['Add 4 tbsp (60 ml) oil.', 'Add 4 tbsp (60 ml) oil.'],
    ['Grease a 9-inch pan.', 'Grease a 23-cm pan.'],
    ['Grease a 9-inch (23 cm) pan.', 'Grease a 23 cm pan.'],
    ['Use a 9x13-inch dish.', 'Use a 23x33-cm dish.'],
    ['Use a 9 x 13 inch (23 x 33 cm) dish.', 'Use a 23 x 33 cm dish.'],
    ['Roll to 1/4-inch (6mm) thick.', 'Roll to 6mm thick.'],
    ['Add 1 cup (8 ounces/240 ml) cream.', 'Add 240 ml cream.'],
    ['Cut into 1 1/2-inch pieces.', 'Cut into 4-cm pieces.'],
    ['Open a 14 oz can.', 'Open a 400 g can.'],
    ['Pour 1/4 cup batter per pancake.', 'Pour 60 ml batter per pancake.'],
    ['Bake at 350°F for 20 minutes.', 'Bake at 350°F for 20 minutes.'],
    ['Fill a cup with water.', 'Fill a cup with water.'],
  ]);
  check('metric', 'de', [
    ['1 Tasse Mehl unterrühren.', '125 g Mehl unterrühren.'],
    ['2 Tassen Wasser aufkochen.', '475 ml Wasser aufkochen.'],
  ]);
  check('us', 'en', [
    ['Add 500 ml water.', 'Add 2 cups water.'],
    ['Add 200 g flour.', 'Add 7 oz flour.'],
    ['Add 1 cup (240 ml) stock.', 'Add 1 cup stock.'],
    ['Grease a 23 cm pan.', 'Grease a 9 inch pan.'],
  ]);
  // Both at once, and what each piece gets only converted
  check('metric', 'en', [
    ['Reserve 2 cups pasta water.', 'Reserve 945 ml pasta water.'],
    ['Pour 1/4 cup batter per pancake.', 'Pour 60 ml batter per pancake.'],
    ['Add 1 cup (240 ml) stock.', 'Add 480 ml stock.'],
  ], 2);
  check('written', 'en', [['Add 1 cup (240 ml) stock to a 9-inch pan.', 'Add 1 cup (240 ml) stock to a 9-inch pan.']]);
});

test('counts of the ingredients in a step follow the servings', async () => {
  const { shownStepText } = await import('../src/lib/stepAmounts.ts');
  const check = (factor, language, ingredients, pairs) => {
    for (const [text, wanted] of pairs) assert.equal(shownStepText(text, factor, language, 'written', ingredients), wanted ?? text);
  };
  const names = ['eggs', 'onion, sliced', 'large lemon', 'red bell peppers', 'garlic', 'tomatoes', 'chicken breasts', 'carrots, peeled'];
  check(2, 'en', names, [
    ['Add 2 eggs and 1 onion.', 'Add 4 eggs and 2 onions.'],
    ['Juice 1 large lemon.', 'Juice 2 large lemons.'],
    ['Slice 2 peppers and 3 garlic cloves.', 'Slice 4 peppers and 6 garlic cloves.'],
    ['Crush 1 garlic clove with 1 tomato.', 'Crush 2 garlic cloves with 2 tomatoes.'],
    ['Beat two eggs with 1 egg yolk.', 'Beat 4 eggs with 2 egg yolks.'],
    ['Use 2 of the eggs plus 1 yolk.', 'Use 4 of the eggs plus 2 yolks.'],
    ['Add 2 eggs, one at a time.', 'Add 4 eggs, one at a time.'],
    ['Add 2 eggs one at a time.', 'Add 4 eggs one at a time.'],
    ['Sear 2 chicken breasts with half an onion.', 'Sear 4 chicken breasts with 1 onion.'],
    ['Add 1-2 carrots and 2 cups water.', 'Add 2-4 carrots and 4 cups water.'],
    ['Cut the onion into 4 wedges.'],
    ['Cut into 4 onion wedges.'],
    ['Serve with 4 lemon wedges.'],
    ['Make 4 wells and crack 1 egg into each.'],
    ['After 5 minutes add eggs.'],
    ['As in step 2 eggs go in last.'],
    ['Add 2 potatoes.'],
    ['Add the egg and an onion.'],
  ]);
  check(0.5, 'en', names, [
    ['Add 2 eggs and 2 tomatoes.', 'Add 1 egg and 1 tomato.'],
    ['Add 4 eggs and 1 onion.', 'Add 2 eggs and ½ onion.'],
  ]);
  const german = ['Eier', 'rote Zwiebel', 'Knoblauch', 'Äpfel', 'Karotten, geschält', 'Fenchel', 'Bio-Zitrone', 'Paprikaschoten'];
  check(2, 'de', german, [
    ['2 Eier und 1 Zwiebel zugeben.', '4 Eier und 2 Zwiebeln zugeben.'],
    ['1 großes Ei mit 1 großen Apfel mischen.', '2 große Eier mit 2 große Äpfel mischen.'],
    ['1 Knoblauchzehe pressen, 1 Eigelb dazu.', '2 Knoblauchzehen pressen, 2 Eigelb dazu.'],
    ['Die Zwiebel in 4 Spalten schneiden.'],
    ['1 Bio-Zitrone auspressen, 1 Zitrone reiben.', '2 Bio-Zitronen auspressen, 2 Zitronen reiben.'],
    ['2 Paprika würfeln.', '4 Paprika würfeln.'],
    ['1 Fenchel hobeln.', '2 Fenchel hobeln.'],
    ['Je 1 Ei in die Mulden geben.'],
  ]);
  check(0.5, 'de', german, [
    ['2 große Eier und 2 rote Zwiebeln.', '1 großes Ei und 1 rote Zwiebel.'],
    ['Mit 2 Eiern verrühren.', 'Mit 1 Ei verrühren.'],
  ]);
  assert.equal(shownStepText('Add 2 eggs.', 1, 'en', 'metric', names), 'Add 2 eggs.');
});

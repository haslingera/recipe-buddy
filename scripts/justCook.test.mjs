// Just cook's table and what the steps make of it.
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { test } from 'node:test';

const stand = (code) => ({ url: `data:text/javascript,${encodeURIComponent(code)}`, shortCircuit: true });
registerHooks({
  resolve(specifier, context, next) {
    if (specifier === 'react') return stand('export const useSyncExternalStore = () => {}');
    try {
      return next(specifier, context);
    } catch (error) {
      if (specifier.startsWith('.') && !specifier.endsWith('.ts')) return next(`${specifier}.ts`, context);
      throw error;
    }
  },
});
const kept = new Map();
globalThis.localStorage = { getItem: (key) => kept.get(key) ?? null, setItem: (key, value) => kept.set(key, value) };

const { ingredients, parts } = await import('../src/lib/justCook/ingredients.ts');
const { flavours } = await import('../src/lib/justCook/flavours.ts');
const dish = await import('../src/lib/justCook/dish.ts');
const { atHome, freshSession, sessionFrom, toggledAtHome, toggledInDish } = await import('../src/lib/justCook/session.ts');
const { loose } = await import('../src/lib/groceries.ts');
const { noPreferences } = await import('../src/lib/diet/diet.ts');

const things = (...ids) => ids.map((id) => ({ id }));
const vegan = { ...noPreferences, diet: 'vegan' };

test('the table holds together', () => {
  const ids = new Set(ingredients.map((each) => each.id));
  assert.equal(ids.size, ingredients.length, 'an id twice');
  for (const each of ingredients) {
    for (const other of each.goes) assert.ok(ids.has(other) && other !== each.id, `${each.id} goes with ${other}`);
    assert.ok(each.parts.length, each.id);
  }
  for (const { key, suits } of flavours) for (const id of suits) assert.ok(ids.has(id), `${key} suits ${id}`);
  // A name means one thing only
  const names = new Map();
  for (const each of ingredients) {
    for (const name of new Set([each.en, each.de, ...(each.also ?? [])].map(loose))) {
      assert.ok(!names.has(name), `${name}: ${names.get(name)} and ${each.id}`);
      names.set(name, each.id);
    }
  }
});

test('every part has something to offer, whatever someone eats', () => {
  const strict = { diet: 'vegan', without: ['gluten', 'dairy', 'nuts', 'eggs', 'fish', 'soy'], dislikes: [] };
  for (const part of parts) for (const preferences of [noPreferences, vegan, strict]) assert.ok(dish.suggestionsFor(part, [], preferences).length >= 3, part);
});

test('suggestions go with most of what is there', () => {
  const there = things('tomato', 'celeriac');
  assert.deepEqual(dish.suggestionsFor('protein', there, noPreferences).slice(0, 3), ['egg', 'lentils', 'whiteBeans']);
  assert.ok(!dish.suggestionsFor('vegetable', there, noPreferences).includes('tomato'));
  assert.ok(!dish.suggestionsFor('protein', there, vegan).some((id) => ['egg', 'chicken', 'salmon', 'halloumi'].includes(id)));
  // By any name it goes by, in either language
  for (const disliked of ['eggs', 'Ei', 'Eier']) assert.ok(!dish.suggestionsFor('protein', there, { ...noPreferences, dislikes: [disliked] }).includes('egg'), disliked);
});

test('while typing, only what someone eats is offered', () => {
  const vegetarian = { ...noPreferences, diet: 'vegetarian' };
  for (const name of ['Ham', 'Schinken', 'Steak', 'Cod']) assert.ok(!dish.maySuggest(name, vegetarian) && dish.maySuggest(name, noPreferences), name);
  assert.ok(dish.maySuggest('Halloumi', vegetarian) && dish.maySuggest('Kohlrabi', noPreferences));
  // Not in the table, so nobody can say
  assert.ok(!dish.maySuggest('Milk', vegan));
  // By its other name, too
  assert.ok(!dish.maySuggest('Courgettes', { ...noPreferences, dislikes: ['zucchini'] }));
});

test('a dislike is a word, not some letters', () => {
  const without = (...dislikes) => ingredients.filter((each) => !dish.eats(each, { ...noPreferences, dislikes })).map((each) => each.id);
  assert.deepEqual(without('Ei'), ['egg']);
  assert.deepEqual(without('Reis'), ['rice', 'noodles']);
  assert.deepEqual(without('ham'), ['sausage']);
  assert.ok(without('beans').includes('whiteBeans') && without('Tomate').includes('tomato'));
});

test('a thing keeps the name it was bought or typed under', () => {
  assert.deepEqual(dish.thingFor('Tomaten', 'en'), { id: 'tomato' });
  assert.deepEqual(dish.thingFor(' Gouda ', 'en'), { id: 'parmesan', name: 'Gouda' });
  assert.equal(dish.thingName(dish.thingFor('Cherry tomatoes', 'en'), 'en'), 'cherry tomatoes');
  assert.deepEqual(dish.thingFor('Kohlrabi', 'en'), { name: 'Kohlrabi' });
  // One or many of it is the same thing
  for (const [one, id] of [['tomato', 'tomato'], ['Karotte', 'carrot'], ['egg', 'egg'], ['Ei', 'egg'], ['Apfel', 'apple'], ['Zitronen', 'lemon']]) assert.deepEqual(dish.thingFor(one, 'de'), { id }, one);
  // Spices, not the vegetable
  assert.deepEqual(dish.thingFor('Pepper', 'en'), { name: 'Pepper' });
  assert.deepEqual(dish.thingFor('paprika', 'en'), { name: 'paprika' });
  assert.deepEqual(dish.thingFor('Paprika', 'de'), { id: 'pepper' });
  assert.deepEqual(dish.unplaced([{ id: 'tomato' }, { name: 'Kohlrabi' }]), [{ name: 'Kohlrabi' }]);
});

test('English names read on in a line, but keep a capital they need', () => {
  for (const [name, read] of [['Kohlrabi', 'kohlrabi'], ['BBQ sauce', 'BBQ sauce'], ['Dijon mustard', 'Dijon mustard']]) assert.equal(dish.thingName({ name }, 'en'), read);
});

test('bought lately: only food it knows, that the person eats, each once', () => {
  const history = ['Tomatoes', 'Kitchen roll', 'tomatoes', 'Chicken breast', 'Gouda'].map((name) => ({ name }));
  assert.deepEqual(dish.boughtThings(history, noPreferences, 'en'), [{ id: 'tomato' }, { id: 'chicken', name: 'Chicken breast' }, { id: 'parmesan', name: 'Gouda' }]);
  assert.deepEqual(dish.boughtThings(history, vegan, 'en'), [{ id: 'tomato' }]);
  assert.equal(dish.boughtThings(ingredients.map((each) => ({ name: each.en })), noPreferences, 'en').length, 12);
});

test('tomatoes are a vegetable and sour; the first part without anything opens', () => {
  const there = things('tomato');
  assert.equal(dish.thingsFor('vegetable', there).length, 1);
  assert.equal(dish.thingsFor('acid', there).length, 1);
  assert.equal(dish.firstEmpty(there), 'protein');
  assert.equal(dish.firstEmpty(things('tomato', 'egg', 'bread', 'feta', 'walnuts')), null);
});

test('flavours: the best first, "as it is" last, none whose main jar someone leaves out', () => {
  const order = dish.flavoursFor(things('tomato', 'courgette', 'pasta'), noPreferences);
  assert.equal(order[0], 'mediterranean');
  assert.equal(order.at(-1), 'plain');
  assert.equal(order.length, flavours.length);
  // Also for someone who doesn't like what makes it
  assert.equal(dish.flavoursFor(things('tomato'), { ...noPreferences, dislikes: ['salt'] }).at(-1), 'plain');
  assert.ok(!dish.flavoursFor(things('tofu'), { ...noPreferences, without: ['soy'] }).includes('soy'));
  assert.deepEqual(dish.jarsOf(dish.flavour('sharp'), vegan).map((jar) => jar.id), ['mustardJar', 'thyme']);
});

test('what was chosen lasts a day, and what is stored is checked', () => {
  const now = Date.now();
  const session = { step: 'dish', things: things('tomato', 'egg'), home: ['tomato'], flavour: 'smoky', ideas: { asked: { language: 'en', things: ['egg'], flavour: 'Smoky', jars: [], diet: 'everything', without: [], dislikes: [], seen: [] }, list: [{ id: 'a', title: 'Soup', minutes: 20, note: 'Warm.', kind: 'soup', savedId: 's' }], rounds: 1 } };
  assert.deepEqual(sessionFrom({ at: now - 1000, session }, now).session, session);
  assert.equal(sessionFrom({ at: now - 25 * 3600 * 1000, session }, now).session, freshSession);
  assert.equal(sessionFrom(null, now).session, freshSession);
  assert.deepEqual(sessionFrom({ at: now, session: { step: 'dish', things: [3, {}, null], flavour: 'none' } }, now).session, { step: 'home', things: [], home: [], flavour: null, ideas: null });
  // As it was kept before it told the two apart
  assert.deepEqual(sessionFrom({ at: now, session: { step: 'dish', things: things('tomato'), flavour: null } }, now).session.home, ['tomato']);
});

test('what the dish gets later is never said to be at home', () => {
  const tomato = { things: things('tomato'), home: ['tomato'] };
  const withEgg = toggledInDish(tomato, { id: 'egg' });
  assert.deepEqual(withEgg, { things: things('tomato', 'egg'), home: ['tomato'] });
  assert.deepEqual(atHome(withEgg), things('tomato'));
  // Said to be at home after all: still once in the dish
  const both = toggledAtHome(withEgg, { id: 'egg' });
  assert.deepEqual(both, { things: things('tomato', 'egg'), home: ['tomato', 'egg'] });
  assert.deepEqual(toggledAtHome(both, { id: 'tomato' }), { things: things('egg'), home: ['egg'] });
  // Out of the dish it is out of step 1; a slip put straight back changes nothing there
  const slip = toggledInDish(both, { id: 'tomato' });
  assert.deepEqual(atHome(slip), things('egg'));
  assert.deepEqual(atHome(toggledInDish(slip, { id: 'tomato' })), things('egg', 'tomato'));
  assert.deepEqual(atHome(toggledAtHome(slip, { id: 'tomato' })), things('egg', 'tomato'));
});

test('ideas: the question, its key and the answer', async () => {
  const { ideasBody, ideasIn, ideasKey } = await import('../src/lib/justCook/ideas.ts');
  const { ideasFrom, ideasPrompt } = await import('../src/lib/recipeImport/dishIdeas.ts');
  const asked = { language: 'en', things: ['tomatoes', 'celeriac'], flavour: 'Smoky', jars: ['cumin'], diet: 'vegetarian', without: ['nuts'], dislikes: ['mushrooms'], seen: [] };
  assert.deepEqual(ideasBody(asked), asked);
  for (const wrong of [{ language: 'fr' }, { things: [] }, { things: [''] }, { things: Array(41).fill('egg') }, { diet: 'keto' }, { without: ['air'] }, { jars: 'cumin' }, { seen: ['x'.repeat(121)] }, { flavour: 3 }]) {
    assert.equal(ideasBody({ ...asked, ...wrong }), null, JSON.stringify(wrong));
  }
  assert.equal(ideasBody(null), null);
  // More of them is the same dish; another flavour isn't
  assert.equal(ideasKey(asked), ideasKey({ ...asked, seen: ['Soup'] }));
  assert.notEqual(ideasKey(asked), ideasKey({ ...asked, flavour: 'Curried' }));

  const soup = { title: 'Smoky tomato soup', minutes: 35, note: 'Something warm.', kind: 'soup' };
  const answer = (ideas) => JSON.stringify({ ideas });
  assert.deepEqual(ideasFrom(answer([soup, { ...soup, title: 'Celeriac bake.' }]), asked), [soup, { ...soup, title: 'Celeriac bake' }]);
  // The same again, one seen before, and what is no idea
  assert.deepEqual(ideasFrom(answer([soup, { ...soup, title: 'Smoky Tomato  Soup' }, { title: 'No time', note: 'x' }, null]), asked), [soup]);
  assert.equal(ideasFrom(answer([soup]), { seen: ['Smoky tomato soup'] }), null);
  // A drawing there isn't: the title says
  assert.equal(ideasFrom(answer([{ ...soup, kind: 'spoon' }]), asked)[0].kind, 'soup');
  assert.equal(ideasFrom('sorry', asked), null);
  assert.deepEqual(ideasIn('nonsense'), []);

  const prompt = ideasPrompt({ ...asked, seen: ['Smoky tomato soup'] });
  for (const said of ['vegetarian', 'nuts and peanuts', 'mushrooms', 'celeriac', 'SEEN']) assert.ok(prompt.includes(said), said);
  // All at once, or what is missing
  assert.ok(ideasPrompt(asked).includes('Think up 6 dishes'));
  assert.ok(prompt.includes('Think up 5 dishes'));
  assert.ok(!ideasPrompt({ ...asked, diet: 'everything', without: [], dislikes: [] }).includes('DISLIKES'));
});

test('the recipe of an idea: the question and the answer', async () => {
  const { ideaOfRecipeId, ideaRecipeId, recipeBody } = await import('../src/lib/justCook/ideas.ts');
  const { ideaRecipeFrom, ideaRecipePrompt } = await import('../src/lib/recipeImport/ideaRecipe.ts');
  const idea = { title: 'Smoky tomato soup', minutes: 35, note: 'Something warm.', kind: 'soup' };
  const asked = { language: 'en', things: ['tomatoes'], flavour: 'Smoky', jars: ['cumin'], diet: 'vegan', without: [], dislikes: ['celery'], seen: [], idea };
  assert.deepEqual(recipeBody(asked), asked);
  assert.equal(recipeBody({ ...asked, idea: { title: 'x' } }), null);
  assert.equal(recipeBody({ ...asked, things: [] }), null);
  assert.equal(recipeBody(null), null);
  assert.equal(ideaOfRecipeId(ideaRecipeId('abc')), 'abc');
  assert.equal(ideaOfRecipeId('3f0c-uuid'), null);

  const prompt = ideaRecipePrompt(asked);
  for (const said of ['Smoky tomato soup', 'vegan', 'celery', '35 minutes']) assert.ok(prompt.includes(said), said);

  const answer = { title: 'Another name', servings: 2, prepTime: 10, cookTime: 40, ingredients: ['400 g tomatoes', '1 tsp cumin'], steps: ['Simmer it all.'], stepIngredients: [[1, 2]], tags: ['soup'] };
  const draft = ideaRecipeFrom(JSON.stringify(answer), asked);
  // Its name, line and time are the idea's
  assert.deepEqual([draft.title, draft.description, draft.prepTime, draft.cookTime, draft.language], ['Smoky tomato soup', 'Something warm.', 10, 25, 'en']);
  assert.deepEqual(draft.stepIngredients, [[0, 1]]);
  assert.deepEqual([ideaRecipeFrom(JSON.stringify({ ...answer, prepTime: 50 }), asked)].map((each) => [each.prepTime, each.cookTime]), [[null, 35]]);
  assert.equal(ideaRecipeFrom(JSON.stringify({ ...answer, steps: [] }), asked), null);
  assert.equal(ideaRecipeFrom('sorry', asked), null);
});

test('a written recipe outlasts ideas for another dish', async () => {
  const storage = new Map();
  globalThis.localStorage ??= { getItem: (key) => storage.get(key) ?? null, setItem: (key, value) => void storage.set(key, value) };
  const { changeIdea, ideaKept, keepIdeas } = await import('../src/lib/justCook/session.ts');
  const asked = (thing) => ({ language: 'en', things: [thing], flavour: 'Smoky', jars: [], diet: 'everything', without: [], dislikes: [], seen: [] });
  const idea = (title) => ({ title, minutes: 20, note: 'Warm.', kind: 'soup' });
  keepIdeas(asked('egg'), [idea('One'), idea('Two')]);
  const { sessionFrom } = await import('../src/lib/justCook/session.ts');
  // Ids are made as they are kept
  const kept = JSON.parse(globalThis.localStorage.getItem('justCook.session')).session.ideas.list;
  assert.equal(kept.length, 2);
  changeIdea(kept[0].id, { recipe: { ingredients: [], steps: [] } });
  keepIdeas(asked('rice'), [idea('Three')]);
  assert.equal(ideaKept(kept[0].id)?.idea.title, 'One');
  assert.equal(ideaKept(kept[1].id), null);
  // And after the app was closed
  const again = sessionFrom(JSON.parse(globalThis.localStorage.getItem('justCook.session')), Date.now()).session.ideas;
  assert.deepEqual([again.list.map((each) => each.title), again.before.map((each) => each.title)], [['Three'], ['One']]);
  // Starting over keeps it too, and the same dish asked about again gets its ideas from the start
  const { changeSession, startedOver } = await import('../src/lib/justCook/session.ts');
  const over = sessionFrom({ at: Date.now(), session: startedOver({ step: 'ideas', things: [], home: [], flavour: null, ideas: again }) }, Date.now()).session;
  assert.deepEqual([over.step, over.ideas.list, over.ideas.rounds, over.ideas.before.map((each) => each.title)], ['home', [], 0, ['One']]);
  changeSession(over);
  keepIdeas(asked('rice'), [idea('Four')]);
  assert.equal(JSON.parse(globalThis.localStorage.getItem('justCook.session')).session.ideas.rounds, 1);
  assert.equal(ideaKept(kept[0].id)?.idea.title, 'One');
});
